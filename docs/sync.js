/**
 * CREM Go! — 獨立雲端即時同步模組（Firebase Firestore 免費方案）
 * - 不在程式碼寫死任何金鑰：使用者於「設定頁」貼上自己的 Firebase Config JSON
 * - 免註冊登入：使用「家庭同步碼（Room ID + 簡易通關碼）」雜湊配對同一份 Firestore 文件
 * - 離線優先（Offline-First）：先存本機，有網路或恢復連線時自動透過 LWW（Last-Write-Wins）合併補同步
 */

import { mergeStatesLWW, normalizeState, nowIso } from './data.js';

const SYNC_SETTINGS_KEY = 'cremgo_sync_config_v1';
const PENDING_PUSH_KEY = 'cremgo_sync_pending_v1';

// Firebase Modular SDK ESM CDN（僅在啟用雲端同步時動態載入，離線純本機模式零網路依賴）
const FIREBASE_APP_CDN = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
const FIREBASE_FIRESTORE_CDN = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

async function hashRoomKey(roomId, passcode) {
  const raw = `cremgo::${roomId.trim().toLowerCase()}::${passcode.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(raw);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `room_${hex.slice(0, 32)}`;
  }
  // Fallback deterministic hash for non-HTTPS local preview
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `room_${(h >>> 0).toString(16)}_${roomId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '')}`;
}

export class CloudSyncManager {
  constructor({ getState, onRemoteMerged, onStatusChange }) {
    this.getState = getState;
    this.onRemoteMerged = onRemoteMerged;
    this.onStatusChange = onStatusChange;

    this.config = this.loadConfig();
    this.status = 'local'; // 'local' | 'syncing' | 'synced' | 'offline' | 'error'
    this.statusDetail = '純本機離線優先模式';

    this.fbApp = null;
    this.db = null;
    this.firestoreMod = null;
    this.docRef = null;
    this.unsubscribe = null;
    this.pushTimer = null;
    this.isApplyingRemote = false;

    window.addEventListener('online', () => this.handleOnline());
    window.addEventListener('offline', () => this.handleOffline());
  }

  loadConfig() {
    try {
      const raw = localStorage.getItem(SYNC_SETTINGS_KEY);
      if (!raw) {
        return { enabled: false, roomId: '', passcode: '', firebaseConfig: null };
      }
      return JSON.parse(raw);
    } catch {
      return { enabled: false, roomId: '', passcode: '', firebaseConfig: null };
    }
  }

  saveConfig(cfg) {
    this.config = cfg;
    localStorage.setItem(SYNC_SETTINGS_KEY, JSON.stringify(cfg));
  }

  setStatus(status, detail) {
    this.status = status;
    this.statusDetail = detail;
    if (this.onStatusChange) {
      this.onStatusChange({ status, detail, config: this.config });
    }
  }

  hasPendingPush() {
    return localStorage.getItem(PENDING_PUSH_KEY) === '1';
  }

  setPendingPush(flag) {
    if (flag) localStorage.setItem(PENDING_PUSH_KEY, '1');
    else localStorage.removeItem(PENDING_PUSH_KEY);
  }

  /**
   * 驗證使用者貼上的 Firebase Config（支援貼 JSON 或整個 const firebaseConfig = {...} 片段）
   */
  static parseFirebaseConfigInput(inputText) {
    const text = (inputText || '').trim();
    if (!text) throw new Error('請貼上 Firebase Config 設定內容');

    // 先嘗試直接 JSON.parse
    let obj = null;
    try {
      obj = JSON.parse(text);
    } catch {
      // 容錯處理：允許使用者直接複製 Firebase Console 的 JS object literal
      const match = text.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('找不到有效的設定大括號 { ... }，請確認貼上格式');
      let jsonLike = match[0]
        .replace(/\/\/.*$/gm, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/([a-zA-Z0-9_]+)\s*:/g, '"$1":')
        .replace(/'/g, '"')
        .replace(/,\s*}/g, '}');
      obj = JSON.parse(jsonLike);
    }

    if (!obj.apiKey || !obj.projectId) {
      throw new Error('Firebase Config 缺少必要欄位（至少需包含 apiKey 與 projectId）');
    }
    return obj;
  }

  async initIfConfigured() {
    if (!this.config?.enabled || !this.config?.firebaseConfig || !this.config?.roomId || !this.config?.passcode) {
      this.setStatus('local', '純本機模式（可於設定頁啟用 Firebase 同步）');
      return false;
    }
    if (!navigator.onLine) {
      this.setStatus('offline', '離線模式（編輯已存本機，連網後自動補同步）');
      return false;
    }
    return this.connect();
  }

  async connect() {
    const { firebaseConfig, roomId, passcode } = this.config;
    if (!firebaseConfig || !roomId || !passcode) {
      this.setStatus('local', '尚未完成同步設定');
      return false;
    }

    this.disconnectListenerOnly();
    this.setStatus('syncing', '正在連線 Firebase 家庭同步房...');

    try {
      const [appMod, fsMod] = await Promise.all([
        import(FIREBASE_APP_CDN),
        import(FIREBASE_FIRESTORE_CDN)
      ]);
      this.firestoreMod = fsMod;

      // 避免重複初始化同名 Firebase App
      const appName = `cremgo_${firebaseConfig.projectId}`;
      const existingApps = appMod.getApps();
      const found = existingApps.find((a) => a.name === appName);
      this.fbApp = found || appMod.initializeApp(firebaseConfig, appName);
      this.db = fsMod.getFirestore(this.fbApp);

      const docId = await hashRoomKey(roomId, passcode);
      this.docRef = fsMod.doc(this.db, 'cremgo_rooms', docId);

      // 首次拉取與雙端 LWW 合併
      const snap = await fsMod.getDoc(this.docRef);
      const localState = this.getState();

      if (snap.exists() && snap.data()?.payload) {
        const remoteState = JSON.parse(snap.data().payload);
        const merged = mergeStatesLWW(localState, remoteState);
        this.isApplyingRemote = true;
        this.onRemoteMerged(merged);
        this.isApplyingRemote = false;

        // 若本機有較新變更或待同步，補推合併後的最新版本上雲
        await this.pushNow(merged);
      } else {
        // 雲端尚無資料，直接建立房間資料
        await this.pushNow(localState);
      }

      // 監聽即時變更（另一支手機一改立刻合併）
      this.unsubscribe = fsMod.onSnapshot(
        this.docRef,
        (docSnap) => {
          if (!docSnap.exists() || !docSnap.data()?.payload) return;
          if (docSnap.metadata.hasPendingWrites) return;
          try {
            const remoteState = JSON.parse(docSnap.data().payload);
            const currentLocal = this.getState();
            const merged = mergeStatesLWW(currentLocal, remoteState);
            this.isApplyingRemote = true;
            this.onRemoteMerged(merged);
            this.isApplyingRemote = false;
            this.setStatus('synced', `已即時同步・房間「${roomId}」`);
          } catch (e) {
            console.error('解析雲端同步資料失敗:', e);
          }
        },
        (err) => {
          console.error('Firestore 監聽中斷:', err);
          if (!navigator.onLine) {
            this.setStatus('offline', '離線模式（連網後自動恢復同步）');
          } else {
            this.setStatus('error', `同步連線異常：${err.message || '請檢查 Firestore 權限規則'}`);
          }
        }
      );

      this.setPendingPush(false);
      this.setStatus('synced', `已即時同步・房間「${roomId}」`);
      return true;
    } catch (err) {
      console.error('Firebase 連線失敗:', err);
      if (!navigator.onLine) {
        this.setStatus('offline', '目前無網路，資料已安全存於本機');
      } else {
        this.setStatus('error', `同步失敗：${err.message || '請確認 Firebase Config 與 Firestore 已啟用'}`);
      }
      return false;
    }
  }

  disconnectListenerOnly() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }

  disableSync() {
    this.disconnectListenerOnly();
    this.saveConfig({ ...this.config, enabled: false });
    this.setPendingPush(false);
    this.setStatus('local', '已切換為純本機模式');
  }

  /**
   * 每次本機狀態變更時呼叫（帶防抖與離線佇列）
   */
  schedulePush(state) {
    if (this.isApplyingRemote) return;
    if (!this.config?.enabled || !this.config?.firebaseConfig) return;

    if (!navigator.onLine) {
      this.setPendingPush(true);
      this.setStatus('offline', '離線中（變更已存本機，連網自動補同步）');
      return;
    }

    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.setStatus('syncing', '正在同步至另一支裝置...');
    this.pushTimer = setTimeout(() => {
      this.pushNow(state);
    }, 650);
  }

  async pushNow(state) {
    if (!this.docRef || !this.firestoreMod) {
      if (this.config?.enabled && navigator.onLine) {
        await this.connect();
      }
      return;
    }

    try {
      const normalized = normalizeState(state);
      const activeBranches = (normalized.routePlanner?.branches || []).filter((b) => !b.deleted);
      const activeHotels = (normalized.accommodation || []).filter((h) => !h.deleted);
      const syncedCalendarEventCount =
        activeHotels.reduce((acc, h) => acc + Object.values(h.calendarEvents || {}).filter((e) => e?.eventId).length, 0) +
        Object.values(normalized.tripInfo?.carRental?.calendarEvents || {}).filter((e) => e?.eventId).length +
        Object.values(normalized.tripInfo?.airportTransfer?.outbound?.calendarEvents || {}).filter((e) => e?.eventId).length +
        Object.values(normalized.tripInfo?.airportTransfer?.return?.calendarEvents || {}).filter((e) => e?.eventId).length;

      await this.firestoreMod.setDoc(
        this.docRef,
        {
          schemaVersion: normalized.schemaVersion,
          updatedAt: nowIso(),
          roomLabel: this.config.roomId,
          routePlannerState: {
            appliedLabel: normalized.routePlanner?.appliedLabel || '',
            appliedAt: normalized.routePlanner?.appliedAt || '',
            selectedPlanIds: Object.fromEntries(activeBranches.map((b) => [b.id, b.selectedPlanId || ''])),
            planCounts: Object.fromEntries(activeBranches.map((b) => [b.id, Array.isArray(b.plans) ? b.plans.length : 0]))
          },
          integrationsState: {
            hasCalendarBridge: Boolean(normalized.integrations?.calendarUrl),
            hasGeminiKey: Boolean(normalized.integrations?.geminiApiKey),
            geminiModel: normalized.integrations?.geminiModel || 'gemini-2.5-flash',
            syncedCalendarEventCount,
            updatedAt: normalized.integrations?.updatedAt || ''
          },
          payload: JSON.stringify(normalized)
        },
        { merge: true }
      );
      this.setPendingPush(false);
      this.setStatus('synced', `已即時同步・房間「${this.config.roomId}」`);
    } catch (err) {
      console.error('上傳同步失敗:', err);
      this.setPendingPush(true);
      if (!navigator.onLine) {
        this.setStatus('offline', '離線中（連網後自動補同步）');
      } else {
        this.setStatus('error', `上傳失敗：${err.message || '請檢查 Firestore 規則'}`);
      }
    }
  }

  handleOffline() {
    if (this.config?.enabled) {
      this.setStatus('offline', '離線模式（行程與 MapCode 可照常瀏覽編輯）');
    } else {
      this.setStatus('offline', '離線模式（純本機運作中）');
    }
  }

  async handleOnline() {
    if (!this.config?.enabled) {
      this.setStatus('local', '純本機模式（網路已恢復）');
      return;
    }
    this.setStatus('syncing', '網路恢復！正在補同步資料...');
    await this.connect();
    if (this.hasPendingPush()) {
      await this.pushNow(this.getState());
    }
  }
}

/**
 * 手動 JSON 備份匯出與匯入工具（無網路／未設雲端時的雙端互通保底）
 */
export function exportStateAsJsonString(state) {
  return JSON.stringify(normalizeState(state), null, 2);
}

export function downloadStateJsonFile(state) {
  const json = exportStateAsJsonString(state);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `CREM_Go_Fuji_${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedStateJson(rawText, currentState, mode = 'merge') {
  const parsed = JSON.parse((rawText || '').trim());
  if (!parsed || typeof parsed !== 'object' || !parsed.tripInfo) {
    throw new Error('JSON 格式不正確，缺少 CREM Go! 旅程結構（tripInfo）');
  }
  if (mode === 'replace') {
    return normalizeState(parsed);
  }
  return mergeStatesLWW(currentState, parsed);
}
