/**
 * CREM Go! — Main Application Controller (Pure Vanilla JS ES Module)
 * 5 Core Modules + Global SOS + Open-Meteo Live Weather + Leaflet Map + Smart Packing + Firebase LWW Sync
 */

import {
  AIRPORT_ROUTES,
  DAY_TRANSPORT_LABELS,
  DEFAULT_GEMINI_MODEL,
  DRIVING_AND_FAMILY_TIPS,
  FAMILY_TAGS,
  FINGER_CARDS,
  FONT_PREF_KEY,
  FONT_THEMES,
  HOTEL_FACILITY_DEFS,
  ITIN_VIEW_KEY,
  MAP_CATEGORIES,
  PACKING_CATEGORIES,
  PLAN_COLOR_PALETTE,
  RESTAURANT_TAGS,
  SAKURA_SITES,
  applyRoutePlannerToItinerary,
  computeSmartPackingSuggestions,
  createDemoState,
  createEmptyState,
  generateId,
  getNextPlanCode,
  getSelectedPlan,
  loadLocalState,
  nowIso,
  saveLocalIntegrations,
  saveLocalState
} from './data.js';

import { FUJI_SPOTS, fetchSpotWeather, getSeasonalReminder } from './weather.js';

import {
  CloudSyncManager,
  downloadStateJsonFile,
  exportStateAsJsonString,
  parseImportedStateJson
} from './sync.js';

import {
  APPS_SCRIPT_TEMPLATE,
  buildCarRentalCalendarSlots,
  buildHotelCalendarSlots,
  buildManualGoogleCalendarUrl,
  buildTransferCalendarSlots,
  getCalendarSyncSummary,
  syncEntityCalendarSlots,
  testCalendarConnection
} from './calendar.js';

import {
  buildItineraryPayloadFromAiPlace,
  compressImageFileToJpeg,
  containsInstagramUrl,
  evaluateItineraryWithGemini,
  extractYouTubeUrls,
  fetchSakuraForecastWithGemini
} from './ai-planner.js';

/* ==========================================================================
   App Runtime State
   ========================================================================== */
let state = loadLocalState();

const VALID_TABS = ['home', 'itinerary', 'planner', 'map', 'hub'];
const HUB_SUB_TABS = ['flight-hotel', 'food-shop', 'prepare', 'sakura'];
const CAROL_MODE_KEY = 'cremgo_carol_mode_v1';
const HOTEL_PHOTOS_KEY = 'cremgo_hotel_photos_v1';

function loadCarolModeFlag() {
  try {
    return localStorage.getItem(CAROL_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveCarolModeFlag(enabled) {
  try {
    localStorage.setItem(CAROL_MODE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

function loadHotelPhotosMap() {
  try {
    const raw = localStorage.getItem(HOTEL_PHOTOS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveHotelPhoto(hotelId, dataUrl) {
  if (!hotelId || !dataUrl) return false;
  try {
    const map = loadHotelPhotosMap();
    map[hotelId] = dataUrl;
    localStorage.setItem(HOTEL_PHOTOS_KEY, JSON.stringify(map));
    return true;
  } catch {
    showToast('照片檔案過大無法儲存，請選擇較小的圖片');
    return false;
  }
}

function loadSavedItinViewMode() {
  try {
    const v = localStorage.getItem(ITIN_VIEW_KEY);
    return v === 'detail' ? 'detail' : 'compact';
  } catch {
    return 'compact';
  }
}

function applyFontTheme(themeKey, { save = false } = {}) {
  const valid = FONT_THEMES.some((f) => f.key === themeKey) ? themeKey : 'jp-minimal';
  document.documentElement.dataset.fontTheme = valid;
  try {
    localStorage.setItem(FONT_PREF_KEY, valid);
  } catch {
    // ignore
  }
  if (save) {
    state.preferences = {
      id: 'prefs_main',
      fontTheme: valid,
      updatedAt: nowIso()
    };
    commitState(false);
  }
}

const ui = {
  carolMode: loadCarolModeFlag(),
  activeTab: 'home',
  activeHubSub: 'flight-hotel',
  selectedDay: 1,
  itineraryViewMode: loadSavedItinViewMode(), // 'compact' (大表・預設) | 'detail' (細項)
  selectedWeatherSpot: 'fujigane',
  weatherData: null,
  weatherLoading: false,
  weatherError: null,
  carRentalExpanded: false,
  sakuraAiLoading: false,
  sakuraAiStatus: '',
  sakuraAiErrorDetails: '',

  // Map state
  mapCategory: 'all',
  sosMode: false,
  pinDropMode: false,
  selectedPinId: null,
  leafletMap: null,
  leafletMarkers: new Map(),
  mapResizeObserver: null,
  mapResizeTimer: null,

  // Food & Shop state
  activeRestTag: 'all',
  onlyFavoriteRest: false,

  // Packing state
  activePackingCat: 'all',

  // Horizontal scroll position memory (prevents snap-back to left on re-render)
  hScrollMap: {},

  // Sync status
  syncStatus: { status: 'local', detail: '純本機模式' }
};

function snapshotHorizontalScrolls(container) {
  if (!container) return {};
  const snap = {};
  container.querySelectorAll('[data-hscroll-key]').forEach((el) => {
    const key = el.dataset.hscrollKey;
    if (!key) return;
    // 若容器目前被隱藏（display:none），clientWidth 為 0，不要覆蓋已記住的有效捲動位置
    if (el.clientWidth > 0) {
      snap[key] = el.scrollLeft;
      ui.hScrollMap[key] = el.scrollLeft;
    } else if (typeof ui.hScrollMap[key] === 'number') {
      snap[key] = ui.hScrollMap[key];
    }
  });
  return snap;
}

function ensureActiveItemVisibleInScroller(scroller, activeEl, { smooth = true } = {}) {
  if (!scroller || !activeEl) return;
  const viewW = scroller.clientWidth;
  if (viewW <= 0 || scroller.scrollWidth <= viewW + 2) return;
  const scrollerRect = scroller.getBoundingClientRect();
  const itemRect = activeEl.getBoundingClientRect();
  if (scrollerRect.width <= 0 || itemRect.width <= 0) return;

  const pad = 12;
  const isClippedLeft = itemRect.left < scrollerRect.left + pad;
  const isClippedRight = itemRect.right > scrollerRect.right - pad;
  if (!isClippedLeft && !isClippedRight) return;

  const itemLeftInScroll = scroller.scrollLeft + (itemRect.left - scrollerRect.left);
  const maxScroll = Math.max(0, scroller.scrollWidth - viewW);
  const targetLeft = Math.max(0, Math.min(maxScroll, itemLeftInScroll - (viewW - itemRect.width) / 2));

  if (smooth && typeof scroller.scrollTo === 'function') {
    scroller.scrollTo({ left: targetLeft, behavior: 'smooth' });
  } else {
    scroller.scrollLeft = targetLeft;
  }
  const key = scroller.dataset.hscrollKey;
  if (key) ui.hScrollMap[key] = targetLeft;
}

function bindHorizontalScrollTracking(container) {
  if (!container) return;
  container.querySelectorAll('[data-hscroll-key]').forEach((el) => {
    if (el.dataset.hscrollBound === '1') return;
    el.dataset.hscrollBound = '1';
    el.addEventListener(
      'scroll',
      () => {
        if (el.clientWidth > 0 && el.dataset.hscrollKey) {
          ui.hScrollMap[el.dataset.hscrollKey] = el.scrollLeft;
        }
      },
      { passive: true }
    );
  });
}

function restoreHorizontalScrolls(container, snap = {}, { activeSelector = '.active', adjustActive = true } = {}) {
  if (!container) return;
  bindHorizontalScrollTracking(container);
  container.querySelectorAll('[data-hscroll-key]').forEach((el) => {
    const key = el.dataset.hscrollKey;
    const saved = Object.prototype.hasOwnProperty.call(snap, key) ? snap[key] : ui.hScrollMap[key];
    if (typeof saved === 'number' && !Number.isNaN(saved) && el.clientWidth > 0) {
      // 立刻同步還原 scrollLeft，避免任何瞬間跳回 0 的閃爍
      el.scrollLeft = saved;
    }
    if (adjustActive && activeSelector && el.clientWidth > 0) {
      const activeEl = el.querySelector(activeSelector);
      if (activeEl) {
        ensureActiveItemVisibleInScroller(el, activeEl, { smooth: true });
      }
    }
  });
}

/* ==========================================================================
   Cloud Sync Manager
   ========================================================================== */
const syncManager = new CloudSyncManager({
  getState: () => state,
  onRemoteMerged: (mergedState) => {
    state = mergedState;
    saveLocalState(state);
    applyFontTheme(state.preferences?.fontTheme || 'jp-minimal', { save: false });
    renderAll();
    showToast('已自動合併另一支裝置的最新編輯');
  },
  onStatusChange: (info) => {
    ui.syncStatus = info;
    updateSyncPillUI(info);
  }
});

function commitState(rerender = true) {
  saveLocalState(state);
  syncManager.schedulePush(state);
  if (rerender) renderAll();
}

/* ==========================================================================
   Utility Helpers
   ========================================================================== */
function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderAiErrorBoxHtml(message, technicalDetails = '') {
  const detailText = String(technicalDetails || '').trim();
  return `
    <div class="ai-status-box is-error" style="flex-direction:column;align-items:stretch;gap:6px;">
      <div>${esc(message || 'AI 評估發生錯誤')}</div>
      ${
        detailText
          ? `
          <details style="font-size:11.5px;font-weight:500;color:var(--text-main);background:rgba(255,255,255,0.68);border:1px solid rgba(217,107,107,0.3);border-radius:10px;padding:6px 9px;">
            <summary style="cursor:pointer;font-weight:700;color:var(--alert-deep);">查看實際 HTTP 狀態碼與 Google API 原始錯誤</summary>
            <pre style="margin:6px 0 0;white-space:pre-wrap;word-break:break-word;font-family:monospace;font-size:11px;line-height:1.45;color:var(--text-main);">${esc(detailText)}</pre>
          </details>
        `
          : ''
      }
    </div>
  `;
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s';
    setTimeout(() => el.remove(), 260);
  }, 2400);
}

async function copyText(text, label = '內容') {
  if (!text) {
    showToast(`沒有可複製的${label}`);
    return;
  }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`📋 已複製${label}：${text}`);
  } catch {
    showToast(`複製失敗，請手動選取：${text}`);
  }
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

function getGoogleMapsUrl({ lat, lng, address, name }) {
  if (typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    const q = encodeURIComponent(name ? `${name}` : `${lat},${lng}`);
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}&query_place_id=&q=${q}`;
  }
  const q = encodeURIComponent(address || name || '富士山');
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getTripTotalDays() {
  let days = 5;
  if (state.tripInfo?.startDate && state.tripInfo?.endDate) {
    const s = new Date(`${state.tripInfo.startDate}T00:00:00`);
    const e = new Date(`${state.tripInfo.endDate}T00:00:00`);
    const diff = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
    if (diff >= 1 && diff <= 30) days = diff;
  }
  const activeItin = (state.itinerary || []).filter((i) => !i.deleted);
  const maxItinDay = activeItin.reduce((acc, item) => Math.max(acc, Number(item.day) || 1), 1);
  return Math.max(days, maxItinDay);
}

function formatDayDate(dayNum) {
  if (!state.tripInfo?.startDate) return '';
  const d = new Date(`${state.tripInfo.startDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + (dayNum - 1));
  const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  return `${d.getMonth() + 1}/${d.getDate()} (${wd})`;
}

function getDayMeta(dayNum) {
  const num = Number(dayNum) || 1;
  if (!state.tripInfo?.startDate) {
    return {
      dayNum: num,
      isoDate: '',
      weekdayLabel: '星期未定',
      shortLabel: `第 ${num} 天`,
      fullLabel: `Day ${num}（日期待定）`
    };
  }
  const d = new Date(`${state.tripInfo.startDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return {
      dayNum: num,
      isoDate: '',
      weekdayLabel: '星期未定',
      shortLabel: `第 ${num} 天`,
      fullLabel: `Day ${num}（日期待定）`
    };
  }
  d.setDate(d.getDate() + (num - 1));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  return {
    dayNum: num,
    isoDate: `${y}-${m}-${day}`,
    weekdayLabel: `星期${wd}`,
    shortLabel: `${d.getMonth() + 1}/${d.getDate()} (週${wd})`,
    fullLabel: `Day ${num}・${y}-${m}-${day}（週${wd}）`
  };
}

function resolveCalendarEntityAndSlots(entityType, entityId) {
  if (entityType === 'hotel') {
    const hotel = (state.accommodation || []).find((h) => h.id === entityId);
    return hotel ? { entity: hotel, slots: buildHotelCalendarSlots(hotel), touch: () => { hotel.updatedAt = nowIso(); } } : null;
  }
  if (entityType === 'carRental') {
    const car = state.tripInfo?.carRental;
    return car ? { entity: car, slots: buildCarRentalCalendarSlots(car), touch: () => { car.updatedAt = nowIso(); } } : null;
  }
  if (entityType === 'transfer') {
    const legKey = entityId === 'return' ? 'return' : 'outbound';
    const data = state.tripInfo?.airportTransfer?.[legKey];
    const flightDate = state.tripInfo?.flights?.[legKey]?.date || '';
    return data
      ? {
          entity: data,
          slots: buildTransferCalendarSlots(legKey, data, flightDate),
          touch: () => { state.tripInfo.airportTransfer.updatedAt = nowIso(); }
        }
      : null;
  }
  return null;
}

function renderCalendarSyncBar({ entityType, entityId, entity, slots }) {
  const summary = getCalendarSyncSummary(entity, slots);
  if (!summary.hasDates) return '';

  const primary = summary.primarySlot;
  const manualUrl = buildManualGoogleCalendarUrl(primary);
  const badgeClass = summary.allSynced ? 'is-synced' : summary.errorCount > 0 ? 'is-error' : 'is-pending';
  const badgeText = summary.allSynced
    ? `📅 已同步日曆（${summary.syncedCount}/${summary.totalDated}）`
    : summary.errorCount > 0
      ? '📅 同步失敗（點此重試）'
      : '📅 尚未同步（點此重試）';

  return `
    <div class="cal-sync-row">
      <button
        type="button"
        class="cal-sync-badge ${badgeClass}"
        data-cal-retry-type="${esc(entityType)}"
        data-cal-retry-id="${esc(entityId)}"
        title="${esc(summary.lastError || (summary.allSynced ? '點擊重新同步至 Google 日曆' : '點此同步或重試'))}"
      >
        ${badgeText}
      </button>
      <a
        class="btn btn-xs btn-cream"
        href="${esc(manualUrl)}"
        target="_blank"
        rel="noopener"
        title="免設定 Apps Script，直接以 Google 日曆網頁開啟預填事件"
      >
        🗓️ 手動開啟 Google 日曆
      </a>
    </div>
  `;
}

async function triggerCalendarSync({ entityType, entityId, forceDeleteAll = false, userTriggered = false }) {
  const resolved = resolveCalendarEntityAndSlots(entityType, entityId);
  if (!resolved) return;

  const hasUrl = Boolean((state.integrations?.calendarUrl || '').trim());
  if (!hasUrl) {
    if (userTriggered) {
      showToast('📅 尚未設定 Apps Script 同步網址，請至「⚙️ 設定頁」填入（或直接點手動開啟 Google 日曆）');
      openSettingsModal('calendar');
    }
    return;
  }

  if (userTriggered) {
    showToast('📅 正在同步至 Google 日曆...');
  }

  const res = await syncEntityCalendarSlots({
    entity: resolved.entity,
    slots: resolved.slots,
    integrations: state.integrations,
    forceDeleteAll
  });

  resolved.touch();
  commitState(true);

  if (res.errors && res.errors.length > 0) {
    showToast(`⚠️ 日曆同步異常：${res.errors[0]}`);
  } else if (forceDeleteAll && res.deleted > 0) {
    showToast(`🗑️ 已從 Google 日曆移除 ${res.deleted} 筆對應提醒`);
  } else if (res.synced > 0 || res.deleted > 0) {
    showToast(`📅 已自動同步 ${res.synced} 筆時間至 Google 日曆！`);
  } else if (userTriggered) {
    showToast('📅 此項目目前沒有包含日期的欄位可同步');
  }
}

/* ==========================================================================
   Two-Stage Swipe-Left-to-Delete Engine (先反灰、再確認)
   - Edge guard: ignore touches within 24px of left/right screen edges
   - Gesture ratio: lock horizontal ONLY when |dx| > |dy| * 1.5
   - Single-active pending card; tap outside / swipe right / cancel restores
   - Supports touch (iPhone PWA + Android APK) & desktop mouse drag fallback
   - Calls stopPropagation() on planner sub-items to prevent Plan A/B/C/D swipe conflict
   ========================================================================== */
let activeSwipeDelWrap = null;

function getSwipeRevealWidth(wrap) {
  return wrap.classList.contains('swipe-del-compact') || wrap.classList.contains('swipe-del-row') ? 138 : 152;
}

function closeActiveSwipeDelete(exceptWrap = null) {
  if (!activeSwipeDelWrap || activeSwipeDelWrap === exceptWrap) return;
  const wrap = activeSwipeDelWrap;
  activeSwipeDelWrap = null;
  wrap.classList.remove('is-pending-delete', 'is-dragging');
  const content = wrap.querySelector('.swipe-del-content');
  if (content) content.style.transform = 'translateX(0px)';
  const actions = wrap.querySelector('.swipe-del-actions');
  if (actions) actions.setAttribute('aria-hidden', 'true');
}

function openSwipeDeleteWrap(wrap) {
  closeActiveSwipeDelete(wrap);
  activeSwipeDelWrap = wrap;
  const revealW = getSwipeRevealWidth(wrap);
  wrap.classList.remove('is-dragging');
  wrap.classList.add('is-pending-delete');
  const content = wrap.querySelector('.swipe-del-content');
  if (content) content.style.transform = `translateX(-${revealW}px)`;
  const actions = wrap.querySelector('.swipe-del-actions');
  if (actions) actions.setAttribute('aria-hidden', 'false');
}

function wrapSwipeDeletable({ type, id, html, compact = false, rowMode = false, stopParent = false, extraAttrs = '' }) {
  const modeCls = rowMode ? ' swipe-del-row' : compact ? ' swipe-del-compact' : '';
  return `
    <div
      class="swipe-del-wrap${modeCls}"
      data-swipe-del-type="${esc(type)}"
      data-swipe-del-id="${esc(id)}"
      ${stopParent ? 'data-swipe-stop-parent="1"' : ''}
      ${extraAttrs}
    >
      <div class="swipe-del-actions" aria-hidden="true">
        <button type="button" class="swipe-del-btn-cancel" data-swipe-cancel>取消</button>
        <button type="button" class="swipe-del-btn-confirm" data-swipe-confirm>確認刪除</button>
      </div>
      <div class="swipe-del-content">
        ${html}
      </div>
    </div>
  `;
}

function hasSyncedCalendarEvent(entity) {
  if (!entity) return false;
  if (entity.eventId) return true;
  const map = entity.calendarEvents;
  if (!map || typeof map !== 'object') return false;
  return Object.values(map).some((rec) => rec && Boolean(rec.eventId));
}

function deleteHotelById(hotelId) {
  const h = (state.accommodation || []).find((x) => x.id === hotelId);
  if (!h) return;
  const shouldDeleteCal = hasSyncedCalendarEvent(h) && Boolean((state.integrations?.calendarUrl || '').trim());
  h.deleted = true;
  h.updatedAt = nowIso();
  commitState(true);
  showToast(`🗑️ 已刪除住宿「${h.name}」`);
  if (shouldDeleteCal) {
    triggerCalendarSync({ entityType: 'hotel', entityId: h.id, forceDeleteAll: true, userTriggered: false });
  }
}

function clearCarRentalRecord() {
  const c = state.tripInfo?.carRental;
  if (!c) return;
  const shouldDeleteCal = hasSyncedCalendarEvent(c) && Boolean((state.integrations?.calendarUrl || '').trim());
  Object.assign(c, {
    company: '',
    carModel: '',
    bookingRef: '',
    pickupBranch: '',
    pickupTime: '',
    returnBranch: '',
    returnTime: '',
    freeCancelDate: '',
    etcNote: '',
    childSeatConfirmed: false,
    childSeatDetail: '',
    emergencyPhone: '',
    updatedAt: nowIso()
  });
  commitState(true);
  showToast('🗑️ 已清除租車預約提醒資訊');
  if (shouldDeleteCal) {
    triggerCalendarSync({ entityType: 'carRental', entityId: 'car', forceDeleteAll: true, userTriggered: false });
  }
}

function executeSwipeDelete(wrap) {
  const type = wrap.dataset.swipeDelType;
  const id = wrap.dataset.swipeDelId;

  if (type === 'itinerary') {
    const item = (state.itinerary || []).find((i) => i.id === id);
    if (!item) return;
    item.deleted = true;
    item.updatedAt = nowIso();
    commitState(true);
    showToast(`🗑️ 已刪除行程「${item.title}」`);
    return;
  }

  if (type === 'plan-item') {
    const [branchId, planId, idxStr] = String(id || '').split('::');
    const idx = Number(idxStr);
    const br = (state.routePlanner?.branches || []).find((b) => b.id === branchId && !b.deleted);
    const pl = br?.plans?.find((p) => p.id === planId);
    if (!pl || !Array.isArray(pl.items) || idx < 0 || idx >= pl.items.length) return;
    const [removed] = pl.items.splice(idx, 1);
    const ts = nowIso();
    pl.updatedAt = ts;
    br.updatedAt = ts;
    state.routePlanner.updatedAt = ts;
    commitState(true);
    showToast(`🗑️ 已從 ${pl.code} 移除「${removed?.title || '子行程'}」`);
    return;
  }

  if (type === 'hotel') {
    deleteHotelById(id);
    return;
  }

  if (type === 'carRental') {
    clearCarRentalRecord();
    return;
  }

  if (type === 'packing') {
    const p = (state.packingList || []).find((x) => x.id === id);
    if (!p) return;
    p.deleted = true;
    p.updatedAt = nowIso();
    commitState(true);
    showToast(`已移除行李項目「${p.text}」`);
    return;
  }

  if (type === 'sakura-note') {
    const n = (state.sakuraTracker?.customNotes || []).find((x) => x.id === id);
    if (!n) return;
    n.deleted = true;
    n.updatedAt = nowIso();
    state.sakuraTracker.updatedAt = nowIso();
    commitState(true);
    showToast(`已刪除櫻花筆記「${n.title}」`);
  }
}

function bindSwipeDeleteHandlers(root) {
  if (!root) return;
  root.querySelectorAll('.swipe-del-wrap').forEach((wrap) => {
    if (wrap.dataset.swipeBound === '1') return;
    wrap.dataset.swipeBound = '1';

    const content = wrap.querySelector('.swipe-del-content');
    const cancelBtn = wrap.querySelector('[data-swipe-cancel]');
    const confirmBtn = wrap.querySelector('[data-swipe-confirm]');
    const stopParent = wrap.dataset.swipeStopParent === '1';
    if (!content) return;

    const SWIPE_OPEN_THRESHOLD = 60;
    const EDGE_GUARD_PX = 24;

    let tracking = false;
    let startX = 0;
    let startY = 0;
    let deltaX = 0;
    let wasPending = false;
    let lockedHorizontal = null;
    let suppressNextClick = false;

    const beginDrag = (clientX, clientY) => {
      // 忽略螢幕左右 24px 邊緣起點，避免與系統側邊返回手勢衝突
      if (clientX < EDGE_GUARD_PX || clientX > window.innerWidth - EDGE_GUARD_PX) {
        tracking = false;
        return false;
      }
      tracking = true;
      startX = clientX;
      startY = clientY;
      deltaX = 0;
      wasPending = wrap.classList.contains('is-pending-delete');
      lockedHorizontal = null;
      return true;
    };

    const moveDrag = (clientX, clientY, event) => {
      if (!tracking) return;
      const dx = clientX - startX;
      const dy = clientY - startY;

      if (lockedHorizontal === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        // 僅在水平位移大於垂直位移 1.5 倍時鎖定左滑，確保頁面上下捲動完全順暢
        if (Math.abs(dx) > Math.abs(dy) * 1.5) {
          lockedHorizontal = true;
          closeActiveSwipeDelete(wrap);
          wrap.classList.add('is-dragging');
        } else {
          lockedHorizontal = false;
          tracking = false;
          return;
        }
      }

      if (!lockedHorizontal) return;
      if (stopParent && event) event.stopPropagation();
      if (event && event.cancelable) event.preventDefault();

      deltaX = dx;
      suppressNextClick = true;
      const revealW = getSwipeRevealWidth(wrap);
      const base = wasPending ? -revealW : 0;
      let nextX = base + dx;
      if (nextX > 0) nextX = Math.min(18, nextX * 0.2);
      if (nextX < -(revealW + 34)) nextX = -(revealW + 34) + (nextX + revealW + 34) * 0.25;
      content.style.transform = `translateX(${nextX}px)`;
    };

    const finishDrag = (event) => {
      if (!tracking) return;
      tracking = false;
      wrap.classList.remove('is-dragging');

      if (!lockedHorizontal) return;
      if (stopParent && event) event.stopPropagation();

      if (!wasPending) {
        if (deltaX <= -SWIPE_OPEN_THRESHOLD) {
          openSwipeDeleteWrap(wrap);
        } else {
          content.style.transform = 'translateX(0px)';
        }
      } else {
        if (deltaX >= 32) {
          closeActiveSwipeDelete();
        } else {
          openSwipeDeleteWrap(wrap);
        }
      }

      setTimeout(() => {
        suppressNextClick = false;
      }, 80);
    };

    // Touch events (iPhone PWA + Android APK / Fold 8)
    content.addEventListener(
      'touchstart',
      (e) => {
        if (stopParent) e.stopPropagation();
        if (!e.touches || e.touches.length !== 1) return;
        beginDrag(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: true }
    );

    content.addEventListener(
      'touchmove',
      (e) => {
        if (stopParent) e.stopPropagation();
        if (!e.touches || e.touches.length !== 1) return;
        moveDrag(e.touches[0].clientX, e.touches[0].clientY, e);
      },
      { passive: false }
    );

    content.addEventListener(
      'touchend',
      (e) => {
        if (stopParent) e.stopPropagation();
        finishDrag(e);
      },
      { passive: true }
    );

    content.addEventListener(
      'touchcancel',
      (e) => {
        if (stopParent) e.stopPropagation();
        finishDrag(e);
      },
      { passive: true }
    );

    // Desktop mouse drag fallback
    const onMouseMove = (e) => moveDrag(e.clientX, e.clientY, e);
    const onMouseUp = (e) => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      finishDrag(e);
    };

    content.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('button, a, input, select, textarea')) return;
      if (stopParent) e.stopPropagation();
      if (beginDrag(e.clientX, e.clientY)) {
        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
      }
    });

    // Clicking grayed-out content restores card safely instead of firing inner buttons
    content.addEventListener(
      'click',
      (e) => {
        if (suppressNextClick) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (wrap.classList.contains('is-pending-delete')) {
          e.preventDefault();
          e.stopPropagation();
          closeActiveSwipeDelete();
        }
      },
      true
    );

    // Cancel button -> restore card
    cancelBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeActiveSwipeDelete();
    });

    // Confirm delete button -> smooth collapse exit animation then commit + sync
    confirmBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (wrap.dataset.deleting === '1') return;
      wrap.dataset.deleting = '1';
      if (activeSwipeDelWrap === wrap) activeSwipeDelWrap = null;
      wrap.style.maxHeight = `${wrap.offsetHeight}px`;
      void wrap.offsetHeight;
      wrap.classList.add('is-collapsing');
      setTimeout(() => {
        executeSwipeDelete(wrap);
      }, 230);
    });
  });
}

/* ==========================================================================
   Modal & Big-Text Card Controllers
   ========================================================================== */
function openModal(title, bodyHtml, onReady) {
  const backdrop = document.getElementById('modalBackdrop');
  document.getElementById('modalTitle').textContent = title;
  const body = document.getElementById('modalBody');
  body.innerHTML = bodyHtml;
  backdrop.classList.remove('hidden');
  if (onReady) onReady(body);
}

function closeModal() {
  document.getElementById('modalBackdrop').classList.add('hidden');
  document.getElementById('modalBody').innerHTML = '';
}

function openBigCard(badgeText, contentHtml) {
  document.getElementById('bigCardBadge').textContent = badgeText;
  document.getElementById('bigCardContent').innerHTML = contentHtml;
  document.getElementById('bigCardBackdrop').classList.remove('hidden');
}

function closeBigCard() {
  document.getElementById('bigCardBackdrop').classList.add('hidden');
}

/* ==========================================================================
   Header, Navigation & Global SOS
   ========================================================================== */
function updateHeaderMeta() {
  const info = state.tripInfo;
  const depDays = daysUntil(info.startDate);
  let countdown = '';
  if (depDays !== null) {
    if (depDays > 0) countdown = `・倒數 ${depDays} 天`;
    else if (depDays === 0) countdown = '・就是今天出發！';
    else countdown = '・旅途進行中';
  }
  const metaText = `${info.title || '富士山親子自駕'}${countdown}`;
  document.getElementById('headerTripMeta').textContent = metaText;
}

function updateSyncPillUI({ status, detail }) {
  const dot = document.getElementById('syncDot');
  const label = document.getElementById('syncLabel');
  if (!dot || !label) return;
  dot.className = `sync-dot status-${status}`;
  const mapLabel = {
    synced: '已同步',
    syncing: '同步中',
    offline: '離線模式',
    local: '本機模式',
    error: '同步異常'
  };
  label.textContent = mapLabel[status] || '本機模式';
  document.getElementById('openSettingsBtn').title = detail || '';
}

function updateSmartPackingBadge() {
  const weatherSummary = ui.weatherData?.advice || null;
  const suggestions = computeSmartPackingSuggestions(state, weatherSummary);
  for (const id of ['smartSuggestBadge', 'smartSubtabBadge']) {
    const badge = document.getElementById(id);
    if (!badge) continue;
    if (suggestions.length > 0) {
      badge.textContent = String(suggestions.length);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
}

function switchHubSub(subName) {
  const target = HUB_SUB_TABS.includes(subName) ? subName : 'flight-hotel';
  ui.activeHubSub = target;
  document.querySelectorAll('.hub-subtab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.hubSub === target);
  });
  document.querySelectorAll('.hub-subpanel').forEach((panel) => {
    panel.classList.toggle('active', panel.dataset.hubPanel === target);
  });
}

function scheduleMapInvalidate(fitBounds = false, delayMs = 150) {
  if (ui.mapResizeTimer) clearTimeout(ui.mapResizeTimer);
  ui.mapResizeTimer = setTimeout(() => {
    if (ui.leafletMap && ui.activeTab === 'map') {
      ui.leafletMap.invalidateSize({ animate: false });
      if (fitBounds) syncMapMarkers(true);
    }
  }, delayMs);
}

function switchTab(tabName, options = {}) {
  closeActiveSwipeDelete();
  let targetTab = tabName;
  let targetHubSub = options.hubSub || null;

  // 舊分頁名稱相容導向至「管家」子分頁，避免出現無效空白頁
  if (HUB_SUB_TABS.includes(targetTab)) {
    targetHubSub = targetTab;
    targetTab = 'hub';
  }
  if (!VALID_TABS.includes(targetTab)) {
    targetTab = 'home';
  }

  ui.activeTab = targetTab;
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.dataset.tab === targetTab);
  });
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === targetTab);
  });

  if (targetTab === 'hub' && targetHubSub) {
    switchHubSub(targetHubSub);
  }

  if (options.scrollTop !== false) {
    window.scrollTo(0, 0);
  }

  if (targetTab === 'map') {
    ensureLeafletMap();
    scheduleMapInvalidate(true, 150);
  } else if (targetTab === 'itinerary') {
    restoreHorizontalScrolls(document.getElementById('itineraryRoot'), {}, {
      activeSelector: '.day-tab-btn.active, .itin-plan-chip.active',
      adjustActive: true
    });
  } else if (targetTab === 'planner') {
    restoreHorizontalScrolls(document.getElementById('plannerRoot'), {}, {
      activeSelector: '.plan-capsule-btn.active',
      adjustActive: true
    });
  }
}

function goHome() {
  closeModal();
  closeBigCard();
  if (!ui.carolMode) {
    switchTab('home', { scrollTop: true });
  }
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  try {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch {
    window.scrollTo(0, 0);
  }
}

function activateGlobalSos() {
  if (ui.carolMode) {
    openCarolSosModal();
    return;
  }
  ui.sosMode = true;
  ui.mapCategory = 'all';
  ui.pinDropMode = false;
  switchTab('map');
  renderMapSidebar();
  renderMapFloatingBar();
  scheduleMapInvalidate(true, 160);
  showToast('🆘 已篩選高亮所有育嬰室、70°C 熱水、尿布台與乾淨廁所據點！');
}

/* ==========================================================================
   Carol Mode (老婆模式) — Minimalist Single-Page Timeline & Inline Editing
   Reads & writes directly to existing state (zero schema changes)
   ========================================================================== */
function getDayIsoDateUtc(dayNum) {
  const start = state.tripInfo?.startDate;
  if (!start) return '';
  const d = new Date(`${start}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + (Number(dayNum) - 1));
  return d.toISOString().slice(0, 10);
}

function getHotelForDay(dayNum) {
  const hotels = (state.accommodation || []).filter((h) => !h.deleted);
  if (hotels.length === 0) return null;

  const dayIso = getDayIsoDateUtc(dayNum);

  // 1) 優先比對 checkIn ~ checkOut 日期區間（含入住當晚，不含退房當日）
  if (dayIso) {
    for (const h of hotels) {
      const inMatch = String(h.checkIn || '').match(/(\d{4}-\d{2}-\d{2})/);
      const outMatch = String(h.checkOut || '').match(/(\d{4}-\d{2}-\d{2})/);
      if (inMatch && outMatch) {
        if (dayIso >= inMatch[1] && dayIso < outMatch[1]) return h;
      } else if (inMatch && dayIso === inMatch[1]) {
        return h;
      }
    }
  }

  // 2) 次要比對 nights 文字中的「Day X – Day Y」
  for (const h of hotels) {
    const m = String(h.nights || '').match(/Day\s*(\d+)\s*[–\-~至到]\s*(?:Day\s*)?(\d+)/i);
    if (m) {
      const startD = Number(m[1]);
      const endD = Number(m[2]);
      if (dayNum >= startD && dayNum < endD) return h;
      if (startD === endD && dayNum === startD) return h;
    }
  }

  return null;
}

function getDayTransportMeta(dayNum) {
  const modeKey = state.tripInfo?.dayTransportModes?.[dayNum] || 'drive';
  const def = DAY_TRANSPORT_LABELS[modeKey] || DAY_TRANSPORT_LABELS.drive;
  return { key: modeKey, ...def };
}

function getPlanBHintForDay(dayNum) {
  const branches = (state.routePlanner?.branches || []).filter(
    (b) => !b.deleted && Array.isArray(b.plans) && b.plans.length > 1
  );
  const br = branches.find(
    (b) => Array.isArray(b.targetDays) && b.targetDays.map(Number).includes(Number(dayNum))
  );
  if (!br) return '';

  const altPlans = br.plans.filter((p) => p.id !== br.selectedPlanId);
  if (altPlans.length === 0) return '';

  const backup =
    altPlans.find((p) => /^plan\s*b$/i.test(String(p.code || '').trim())) ||
    altPlans.find((p) => /雨|備案|室內|櫻/.test(`${p.title || ''}${p.badge || ''}`)) ||
    altPlans[0];
  if (!backup) return '';

  const cleanTitle = (s) =>
    String(s || '')
      .replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '')
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .trim();

  const dayBackupItems = (backup.items || [])
    .filter((it) => Number(it.day) === Number(dayNum) && it.title)
    .map((it) => cleanTitle(it.title))
    .filter(Boolean);

  if (dayBackupItems.length > 0) {
    const joined = dayBackupItems.slice(0, 3).join('、');
    if (backup.badge) return `${backup.badge}改去 ${joined}`;
    return `改去 ${joined}`;
  }
  return cleanTitle(backup.title);
}

function openCarolSosModal() {
  const sosPins = (state.mapPins || []).filter((p) => {
    if (p.deleted) return false;
    const s = p.sos || {};
    return s.hasNursingRoom || s.hasHotWater70 || s.hasDiaperTable || s.hasCleanToilet;
  });

  openModal(
    '育嬰室 / 70°C 熱水 / 廁所救急',
    `
    <div class="carol-sos-list">
      ${
        sosPins.length === 0
          ? `<div style="font-size:14px;color:var(--text-sub);padding:12px 0;">目前尚無育嬰室或廁所資料。</div>`
          : sosPins
              .map((pin) => {
                const s = pin.sos || {};
                const marks = [
                  s.hasNursingRoom ? '育嬰室' : '',
                  s.hasHotWater70 ? '70°C 熱水' : '',
                  s.hasDiaperTable ? (s.dadCanEnter ? '尿布台（爸爸可進）' : '尿布台') : '',
                  s.hasCleanToilet ? '乾淨廁所' : ''
                ]
                  .filter(Boolean)
                  .join('・');
                const detail = s.floorNote || pin.notes || '';
                return `
                  <div class="carol-sos-item">
                    <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:4px;">
                      <div style="font-size:15px;font-weight:700;color:var(--text-main);">${esc(pin.name)}</div>
                      <div style="font-size:12px;color:var(--coral-deep);font-weight:600;">${esc(marks)}</div>
                      ${detail ? `<div style="font-size:12.5px;color:var(--text-sub);line-height:1.5;">${esc(detail)}</div>` : ''}
                    </div>
                    <a class="carol-nav-btn" href="${esc(getGoogleMapsUrl(pin))}" target="_blank" rel="noopener">導航</a>
                  </div>
                `;
              })
              .join('')
      }
    </div>
  `
  );
}

function applyCarolModeUI() {
  const enabled = Boolean(ui.carolMode);
  document.body.classList.toggle('carol-mode', enabled);

  const toggleBtn = document.getElementById('carolModeToggleBtn');
  if (toggleBtn) {
    toggleBtn.classList.toggle('active', enabled);
    toggleBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }

  const carolRoot = document.getElementById('carolModeRoot');
  if (carolRoot) {
    carolRoot.classList.toggle('hidden', !enabled);
  }

  if (enabled) {
    renderCarolModeView();
  } else {
    renderAll();
  }
}

function toggleCarolMode(nextEnabled) {
  ui.carolMode = Boolean(nextEnabled);
  saveCarolModeFlag(ui.carolMode);
  closeModal();
  closeBigCard();
  applyCarolModeUI();
  window.scrollTo(0, 0);
  showToast(ui.carolMode ? '已切換為 Carol Mode（極簡時間軸）' : '已恢復完整模式');
}

function renderCarolModeView() {
  const root = document.getElementById('carolModeRoot');
  if (!root || !ui.carolMode) return;

  const totalDays = getTripTotalDays();
  const photosMap = loadHotelPhotosMap();

  const daysHtml = Array.from({ length: totalDays }, (_, idx) => {
    const dayNum = idx + 1;
    const dateLabel = formatDayDate(dayNum) || `第 ${dayNum} 天`;
    const dayItems = (state.itinerary || [])
      .filter((i) => !i.deleted && Number(i.day) === dayNum)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    const hotel = getHotelForDay(dayNum);
    const planBHint = getPlanBHintForDay(dayNum);
    const transport = getDayTransportMeta(dayNum);

    let hotelHtml = '';
    if (hotel) {
      const photoSrc = photosMap[hotel.id] || hotel.photo || hotel.photoUrl || '';
      const hotelNavUrl = getGoogleMapsUrl({ address: hotel.address, name: hotel.jpName || hotel.name });
      hotelHtml = `
        <div class="carol-hotel-card" data-carol-hotel-card="${esc(hotel.id)}">
          <button type="button" class="carol-hotel-photo-btn" data-carol-change-photo="${esc(hotel.id)}" aria-label="更換飯店照片">
            ${
              photoSrc
                ? `<img src="${esc(photoSrc)}" alt="${esc(hotel.name)}" class="carol-hotel-photo-img" />
                   <span class="carol-hotel-photo-chip">點一下換圖</span>`
                : `<div class="carol-hotel-photo-placeholder">
                     <div class="carol-hotel-photo-placeholder-title">${esc(hotel.name)}</div>
                     <div class="carol-hotel-photo-placeholder-sub">點一下選擇飯店照片</div>
                   </div>`
            }
          </button>
          <div class="carol-hotel-body">
            <div class="carol-hotel-top">
              <div style="min-width:0;flex:1;">
                <div class="carol-hotel-kicker">今晚住宿</div>
                <div
                  class="carol-hotel-name carol-editable"
                  contenteditable="true"
                  spellcheck="false"
                  data-carol-edit-type="hotel"
                  data-carol-edit-id="${esc(hotel.id)}"
                  data-carol-edit-field="name"
                  data-placeholder="飯店名稱"
                >${esc(hotel.name)}</div>
              </div>
              <a class="carol-nav-btn" data-carol-hotel-nav="${esc(hotel.id)}" href="${esc(hotelNavUrl)}" target="_blank" rel="noopener">導航</a>
            </div>
            ${hotel.stayHint ? `<div class="carol-hotel-hint">${esc(hotel.stayHint)}</div>` : ''}
            <div
              class="carol-hotel-addr carol-editable"
              contenteditable="true"
              spellcheck="false"
              data-carol-edit-type="hotel"
              data-carol-edit-id="${esc(hotel.id)}"
              data-carol-edit-field="address"
              data-placeholder="點此填寫飯店地址"
            >${esc(hotel.address || '')}</div>
            <div class="carol-hotel-times">
              <span class="carol-hotel-time-item">
                <span class="carol-hotel-time-label">入住</span>
                <span
                  class="carol-editable"
                  contenteditable="true"
                  spellcheck="false"
                  data-carol-edit-type="hotel"
                  data-carol-edit-id="${esc(hotel.id)}"
                  data-carol-edit-field="checkIn"
                  data-placeholder="15:00"
                >${esc(hotel.checkIn || '15:00')}</span>
              </span>
              <span class="carol-hotel-time-item">
                <span class="carol-hotel-time-label">退房</span>
                <span
                  class="carol-editable"
                  contenteditable="true"
                  spellcheck="false"
                  data-carol-edit-type="hotel"
                  data-carol-edit-id="${esc(hotel.id)}"
                  data-carol-edit-field="checkOut"
                  data-placeholder="10:00"
                >${esc(hotel.checkOut || '10:00')}</span>
              </span>
            </div>
          </div>
        </div>
      `;
    }

    const itemsHtml =
      dayItems.length === 0
        ? `<div class="carol-empty-day">這天尚未安排行程</div>`
        : `
          <div class="carol-itin-list">
            ${dayItems
              .map((item) => {
                const navUrl = getGoogleMapsUrl({
                  lat: item.lat,
                  lng: item.lng,
                  address: item.address,
                  name: item.title
                });
                return `
                  <div class="carol-itin-row" data-carol-itin-row="${esc(item.id)}">
                    <div
                      class="carol-itin-time carol-editable"
                      contenteditable="true"
                      spellcheck="false"
                      data-carol-edit-type="itinerary"
                      data-carol-edit-id="${esc(item.id)}"
                      data-carol-edit-field="time"
                      data-placeholder="09:00"
                    >${esc(item.time || '')}</div>
                    <div class="carol-itin-main">
                      <div
                        class="carol-itin-title carol-editable"
                        contenteditable="true"
                        spellcheck="false"
                        data-carol-edit-type="itinerary"
                        data-carol-edit-id="${esc(item.id)}"
                        data-carol-edit-field="title"
                        data-placeholder="地點名稱"
                      >${esc(item.title || '')}</div>
                      <div
                        class="carol-itin-addr carol-editable"
                        contenteditable="true"
                        spellcheck="false"
                        data-carol-edit-type="itinerary"
                        data-carol-edit-id="${esc(item.id)}"
                        data-carol-edit-field="address"
                        data-placeholder="點此填寫地址"
                      >${esc(item.address || '')}</div>
                      ${item.carolTip ? `<div class="carol-itin-tip">${esc(item.carolTip)}</div>` : ''}
                    </div>
                    <a class="carol-nav-btn" data-carol-itin-nav="${esc(item.id)}" href="${esc(navUrl)}" target="_blank" rel="noopener">導航</a>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;

    const backupHtml = planBHint
      ? `<div class="carol-backup-note"><strong>備案：</strong>${esc(planBHint)}</div>`
      : '';

    return `
      <article class="carol-day-card" data-carol-day="${dayNum}">
        <header class="carol-day-head">
          <div class="carol-day-num">Day ${dayNum}</div>
          <div class="carol-day-head-right">
            <span class="carol-day-mode">${esc(transport.label)}</span>
            <div class="carol-day-date">${esc(dateLabel)}</div>
          </div>
        </header>
        ${hotelHtml}
        ${itemsHtml}
        ${backupHtml}
      </article>
    `;
  }).join('');

  root.innerHTML = `
    <div class="carol-timeline">
      <div class="carol-intro-bar">
        <h2 class="carol-intro-title">${esc(state.tripInfo?.title || '日本富士山親子自駕')}</h2>
        <span class="carol-intro-hint">點文字可直接修改</span>
      </div>
      ${daysHtml}
      <input type="file" accept="image/*" id="carolHotelPhotoInput" class="hidden" />
    </div>
  `;

  // 1) Hotel Photo Picker (reuses existing compressImageFileToJpeg logic)
  let targetPhotoHotelId = '';
  const photoInput = root.querySelector('#carolHotelPhotoInput');

  root.querySelectorAll('[data-carol-change-photo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      targetPhotoHotelId = btn.dataset.carolChangePhoto || '';
      if (photoInput) {
        photoInput.value = '';
        photoInput.click();
      }
    });
  });

  photoInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file || !targetPhotoHotelId) return;
    try {
      const compressed = await compressImageFileToJpeg(file, 960, 0.78);
      const dataUrl = `data:${compressed.mimeType || 'image/jpeg'};base64,${compressed.base64}`;
      if (saveHotelPhoto(targetPhotoHotelId, dataUrl)) {
        renderCarolModeView();
        showToast('已更換飯店照片');
      }
    } catch (err) {
      showToast(err?.message || '圖片處理失敗，請換一張照片再試');
    } finally {
      photoInput.value = '';
    }
  });

  // 2) Spreadsheet-like Inline Editing (contenteditable -> direct write back to state + commitState)
  root.querySelectorAll('.carol-editable').forEach((el) => {
    el.dataset.origVal = el.textContent.trim();

    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        el.blur();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        el.textContent = el.dataset.origVal || '';
        el.blur();
      }
    });

    el.addEventListener('paste', (e) => {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData)?.getData('text/plain') || '';
      const clean = text.replace(/\r?\n/g, ' ');
      if (document.queryCommandSupported?.('insertText')) {
        document.execCommand('insertText', false, clean);
      } else {
        el.textContent = `${el.textContent}${clean}`;
      }
    });

    el.addEventListener('blur', () => {
      const nextVal = el.textContent.replace(/\s+/g, ' ').trim();
      const origVal = el.dataset.origVal || '';
      el.textContent = nextVal;
      if (nextVal === origVal) return;

      const editType = el.dataset.carolEditType;
      const editId = el.dataset.carolEditId;
      const field = el.dataset.carolEditField;
      if (!editType || !editId || !field) return;

      if (editType === 'itinerary') {
        const item = (state.itinerary || []).find((i) => i.id === editId && !i.deleted);
        if (!item) return;
        item[field] = nextVal;
        item.updatedAt = nowIso();
        el.dataset.origVal = nextVal;
        commitState(false);

        const navLink = root.querySelector(`[data-carol-itin-nav="${CSS.escape(editId)}"]`);
        if (navLink) {
          navLink.href = getGoogleMapsUrl({
            lat: item.lat,
            lng: item.lng,
            address: item.address,
            name: item.title
          });
        }
        if (field === 'time') {
          renderCarolModeView();
        }
        showToast('已儲存行程修改');
      } else if (editType === 'hotel') {
        const hotel = (state.accommodation || []).find((h) => h.id === editId && !h.deleted);
        if (!hotel) return;
        hotel[field] = nextVal;
        hotel.updatedAt = nowIso();
        el.dataset.origVal = nextVal;
        commitState(false);

        // 同一飯店若跨兩晚，同步更新同一畫面上另一張卡片顯示與導航連結
        root
          .querySelectorAll(`[data-carol-edit-type="hotel"][data-carol-edit-id="${CSS.escape(editId)}"][data-carol-edit-field="${CSS.escape(field)}"]`)
          .forEach((mirror) => {
            if (mirror !== el) {
              mirror.textContent = nextVal;
              mirror.dataset.origVal = nextVal;
            }
          });
        const newNavHref = getGoogleMapsUrl({ address: hotel.address, name: hotel.jpName || hotel.name });
        root.querySelectorAll(`[data-carol-hotel-nav="${CSS.escape(editId)}"]`).forEach((link) => {
          link.href = newNavHref;
        });
        showToast('已儲存住宿修改');
      }
    });
  });
}

/* ==========================================================================
   Weather Loader
   ========================================================================== */
async function loadWeather(spotId = ui.selectedWeatherSpot, forceToast = false) {
  ui.selectedWeatherSpot = spotId;
  ui.weatherLoading = true;
  ui.weatherError = null;
  renderHomeTab();

  try {
    const data = await fetchSpotWeather(spotId);
    ui.weatherData = data;
    ui.weatherLoading = false;
    ui.weatherError = null;
    if (forceToast) {
      showToast(data.fromCache ? '⛅ 目前離線，已顯示快取天氣預報' : `🌤️ 已更新${data.spot.name}最新 7 天天氣`);
    }
  } catch {
    ui.weatherLoading = false;
    ui.weatherError = '目前無法連線 Open-Meteo，請連網後點擊重新整理。';
  }
  renderHomeTab();
  renderPrepareTab();
  updateSmartPackingBadge();
}

/* ==========================================================================
   TAB 1: 行程、天氣與自駕管家
   ========================================================================== */
function getPreTripAlerts() {
  const alerts = [];
  const tr = state.tripInfo.airportTransfer;

  // 去程機場接送未預約
  if (!tr.outbound.booked) {
    const d = daysUntil(tr.outbound.deadlineDate);
    let badge = '尚未預約';
    if (d !== null) badge = d < 0 ? `已過截止日 ${Math.abs(d)} 天！` : d === 0 ? '今天截止！' : `剩 ${d} 天截止`;
    alerts.push({
      id: 'alert_tr_out',
      icon: '🚗',
      text: `去程機場接送尚未標記「已預約」（截止日 ${tr.outbound.deadlineDate || '未填'}）`,
      badge,
      targetTab: 'flight-hotel',
      scrollId: 'airportTransferSection'
    });
  }

  // 回程機場接送未預約
  if (!tr.return.booked) {
    const d = daysUntil(tr.return.deadlineDate);
    let badge = '尚未預約';
    if (d !== null) badge = d < 0 ? `已過截止日 ${Math.abs(d)} 天！` : d === 0 ? '今天截止！' : `剩 ${d} 天截止`;
    alerts.push({
      id: 'alert_tr_ret',
      icon: '🚕',
      text: `回程機場接送尚未標記「已預約」（截止日 ${tr.return.deadlineDate || '未填'}）`,
      badge,
      targetTab: 'flight-hotel',
      scrollId: 'airportTransferSection'
    });
  }

  // 橫濱 → 成田日本送機包車尚未預約
  const jc = state.tripInfo?.japanCharter;
  if (jc && jc.date && !jc.booked) {
    const jd = daysUntil(jc.deadlineDate);
    let badge = '待預訂';
    if (jd !== null) badge = jd < 0 ? `已過建議預訂日` : jd === 0 ? '今天截止' : `剩 ${jd} 天前訂`;
    alerts.push({
      id: 'alert_japan_charter',
      icon: '🚐',
      text: `3/27 橫濱 → 成田包車送機尚未預約（需 Hiace＋2 張汽座，建議 ${jc.deadlineDate || '出發前 1–2 個月'} 預訂）`,
      badge,
      targetTab: 'flight-hotel',
      scrollId: 'japanCharterSection'
    });
  }

  // 搶票紅燈待辦（例如 2027-02-25 10:00 JST 麵包超人博物館開賣）
  const urgentTodos = (state.preTripTodos || []).filter((t) => !t.deleted && !t.done && t.urgent);
  for (const td of urgentTodos) {
    const tdDays = daysUntil(td.dueDate);
    let badge = td.dueDate || '重要搶票';
    if (tdDays !== null && tdDays >= 0) {
      badge = tdDays === 0 ? '今天開搶！' : `倒數 ${tdDays} 天`;
    }
    alerts.push({
      id: `alert_todo_${td.id}`,
      icon: '🎟️',
      text: td.title,
      badge,
      targetTab: 'home',
      scrollId: 'preTripTimelineCard'
    });
  }

  // 飯店免費取消截止日提醒
  const activeHotels = (state.accommodation || []).filter((h) => !h.deleted);
  for (const h of activeHotels) {
    if (!h.freeCancelDate) continue;
    const d = daysUntil(h.freeCancelDate);
    if (d !== null && d >= 0 && d <= 10) {
      alerts.push({
        id: `alert_hotel_${h.id}`,
        icon: '🏨',
        text: `「${h.name}」免費取消截止日：${h.freeCancelDate}`,
        badge: d === 0 ? '今天截止' : `剩 ${d} 天`,
        targetTab: 'flight-hotel',
        scrollId: `hotelCard_${h.id}`
      });
    }
  }

  // 租車免費取消截止日提醒
  if (state.tripInfo?.carRental?.freeCancelDate) {
    const cd = daysUntil(state.tripInfo.carRental.freeCancelDate);
    if (cd !== null && cd >= 0 && cd <= 10) {
      alerts.push({
        id: 'alert_car_cancel',
        icon: '🚗',
        text: `租車「${state.tripInfo.carRental.company || '自駕租車'}」免費取消截止日：${state.tripInfo.carRental.freeCancelDate}`,
        badge: cd === 0 ? '今天截止' : `剩 ${cd} 天`,
        targetTab: 'home',
        scrollId: 'homeCarRentalCard'
      });
    }
  }

  // 出發日倒數 7 天內提醒
  const depDays = daysUntil(state.tripInfo.startDate);
  if (depDays !== null && depDays >= 0 && depDays <= 7) {
    alerts.push({
      id: 'alert_dep',
      icon: '✈️',
      text: `距離出發日（${state.tripInfo.startDate}）只剩 ${depDays} 天！請確認護照、駕照正本與日文譯本`,
      badge: depDays === 0 ? '今日出發' : `倒數 ${depDays} 天`,
      targetTab: 'prepare',
      scrollId: 'packingSection'
    });
  }

  return alerts;
}

/* ==========================================================================
   TAB 1: 主頁（Home 總覽儀表板：今日行程預覽、富士山天氣、航班租車接送提醒、SOS 快捷）
   ========================================================================== */
function getCurrentTripDay() {
  const totalDays = getTripTotalDays();
  if (state.tripInfo?.startDate) {
    const diff = daysUntil(state.tripInfo.startDate);
    if (diff !== null && diff <= 0) {
      const dayIdx = Math.abs(diff) + 1;
      if (dayIdx >= 1 && dayIdx <= totalDays) return dayIdx;
    }
  }
  return Math.min(ui.selectedDay || 1, totalDays);
}

function renderHomeTab() {
  const root = document.getElementById('homeRoot');
  if (!root) return;

  const alerts = getPreTripAlerts();
  const car = state.tripInfo.carRental;
  const fl = state.tripInfo.flights;
  const tr = state.tripInfo.airportTransfer;
  const seasonal = getSeasonalReminder(state.tripInfo.startDate);
  const planner = state.routePlanner || {};

  const previewDay = getCurrentTripDay();
  const dayItems = (state.itinerary || [])
    .filter((i) => !i.deleted && Number(i.day) === previewDay)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const upcomingItems = dayItems.filter((i) => !i.visited);
  const previewList = (upcomingItems.length > 0 ? upcomingItems : dayItems).slice(0, 3);
  const visitedCount = dayItems.filter((i) => i.visited).length;

  // Alert Banner HTML
  const alertHtml =
    alerts.length > 0
      ? `
    <div class="alert-banner">
      <div class="alert-banner-title">
        <span>⏰ 行前重要待辦提醒（${alerts.length} 項）</span>
      </div>
      ${alerts
        .map(
          (a) => `
        <div class="alert-item-row" data-jump-tab="${esc(a.targetTab)}" data-jump-id="${esc(a.scrollId)}">
          <span>${a.icon} ${esc(a.text)}</span>
          <span class="badge badge-alert">${esc(a.badge)} →</span>
        </div>
      `
        )
        .join('')}
    </div>
  `
      : '';

  // Today Itinerary Preview Card
  const todayPreviewHtml = `
    <div class="card home-preview-card" id="homeTodayPreviewCard">
      <div class="card-header" style="margin-bottom:8px;">
        <div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <h3 class="card-title">🗓️ 今日行程預覽（Day ${previewDay}）</h3>
            <span class="badge badge-coral">${esc(formatDayDate(previewDay) || `第 ${previewDay} 天`)}</span>
          </div>
          <p class="card-subtitle">已造訪 ${visitedCount} / ${dayItems.length} 站・點擊卡片立即進入正式行程表</p>
        </div>
        <button type="button" class="btn btn-xs btn-primary" id="homeGoItinBtn">看完整行程 →</button>
      </div>

      ${
        planner.appliedLabel
          ? `<div style="margin-bottom:9px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:var(--sage-soft);padding:6px 10px;border-radius:10px;font-size:12px;color:var(--sage-deep);font-weight:700;">
              <span>🌿 套用路線：${esc(planner.appliedLabel)}</span>
              <button type="button" class="btn btn-xs btn-outline" id="homeGoPlannerBtn" onclick="event.stopPropagation()">切換預排</button>
             </div>`
          : ''
      }

      ${
        previewList.length === 0
          ? `<div style="padding:14px;background:var(--bg-page);border-radius:14px;text-align:center;color:var(--text-sub);font-size:13px;">Day ${previewDay} 尚無行程，點擊前往安排！</div>`
          : `<div style="display:flex;flex-direction:column;gap:7px;">
              ${previewList
                .map(
                  (it) => `
                <div class="preview-stop-row">
                  <div style="min-width:0;">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <span class="badge badge-coral">${esc(it.time || '--:--')}</span>
                      <span style="font-weight:800;font-size:13.8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(it.title)}</span>
                    </div>
                    ${it.mapCode ? `<div style="font-size:11.5px;color:var(--text-sub);margin-top:2px;">MapCode：<strong>${esc(it.mapCode)}</strong></div>` : ''}
                  </div>
                  ${
                    it.mapCode
                      ? `<button type="button" class="btn btn-xs btn-cream" data-copy="${esc(it.mapCode)}" data-copy-label="MapCode" onclick="event.stopPropagation()">複製</button>`
                      : `<span style="color:var(--text-muted);font-size:13px;">›</span>`
                  }
                </div>
              `
                )
                .join('')}
            </div>`
      }
    </div>
  `;

  // Quick Flight / Car / Transfer Highlights + SOS Quick Entry
  const transferDoneCount = (tr.outbound.booked ? 1 : 0) + (tr.return.booked ? 1 : 0);
  const quickHubHtml = `
    <div class="card">
      <div class="card-header" style="margin-bottom:10px;">
        <div>
          <h3 class="card-title">✈️ 航班・租車・接送重點總覽</h3>
          <p class="card-subtitle">${esc(state.tripInfo.startDate || '')} ～ ${esc(state.tripInfo.endDate || '')}・${state.tripInfo.adults || 2} 大 ${state.tripInfo.children || 0} 小</p>
        </div>
        <button type="button" class="btn btn-xs btn-cream" id="homeEditTripBtn">✏️ 旅程設定</button>
      </div>

      <div class="home-kpi-grid">
        <button type="button" class="home-kpi-tile" data-jump-tab="flight-hotel" data-jump-id="flightHotelRoot">
          <span style="font-size:11.5px;font-weight:800;color:var(--text-sub);">✈️ 去程航班</span>
          <span style="font-size:15px;font-weight:900;color:var(--text-main);">${esc(fl.outbound.flightNo || '未填')}・${esc(fl.outbound.departTime || '--:--')}</span>
          <span style="font-size:11.5px;color:var(--text-sub);">${esc(fl.outbound.departAirport || '')} → ${esc(fl.outbound.arriveAirport || '')}</span>
        </button>
        <button type="button" class="home-kpi-tile" data-jump-tab="flight-hotel" data-jump-id="airportTransferSection" style="background:${transferDoneCount === 2 ? 'var(--sage-soft)' : 'var(--alert-soft)'};">
          <span style="font-size:11.5px;font-weight:800;color:${transferDoneCount === 2 ? 'var(--sage-deep)' : 'var(--alert-deep)'};">🚕 機場接送</span>
          <span style="font-size:15px;font-weight:900;color:${transferDoneCount === 2 ? 'var(--sage-deep)' : 'var(--alert-deep)'};">${transferDoneCount === 2 ? '✅ 皆已預約' : `⚠️ 尚有 ${2 - transferDoneCount} 趟未約`}</span>
          <span style="font-size:11.5px;color:var(--text-sub);">點擊直達預約管理 →</span>
        </button>
        <button type="button" class="home-kpi-tile" id="homeSosQuickBtn" style="background:var(--alert-soft);border-color:rgba(217,107,107,0.4);">
          <span style="font-size:11.5px;font-weight:800;color:var(--alert-deep);">🆘 親子急救地圖</span>
          <span style="font-size:14.5px;font-weight:900;color:var(--alert-deep);">急找育嬰室／熱水／廁所</span>
          <span style="font-size:11.5px;color:#7D3333;">一鍵顯示精確樓層與爸爸可否進入</span>
        </button>
        <button type="button" class="home-kpi-tile" id="homePlannerQuickBtn" style="background:var(--sage-soft);border-color:rgba(127,166,138,0.45);">
          <span style="font-size:11.5px;font-weight:700;color:var(--sage-deep);">多方案預排</span>
          <span style="font-size:14px;font-weight:700;color:var(--sage-deep);">樹枝圖切換 Plan A / B / C</span>
          <span style="font-size:11.5px;color:var(--sage-deep);">自由增減方案・左右切換 →</span>
        </button>
      </div>

      <button type="button" class="btn btn-cream btn-block" id="homeSakuraQuickBtn" style="margin-top:9px;justify-content:space-between;padding:9px 13px;border-radius:14px;">
        <span style="font-weight:600;">🌸 3 月下旬櫻花情報（南足柄早櫻・橫濱・御殿場）</span>
        <span style="color:var(--coral-deep);font-size:12.5px;">前往 →</span>
      </button>
    </div>
  `;

  // Pre-Trip Action & Ticket Countdown Timeline Card
  const activeTodos = (state.preTripTodos || []).filter((t) => !t.deleted);
  const doneTodoCnt = activeTodos.filter((t) => t.done).length;
  const preTripTimelineHtml =
    activeTodos.length > 0
      ? `
    <div class="card" id="preTripTimelineCard">
      <div class="card-header" style="margin-bottom:10px;">
        <div>
          <h3 class="card-title">🎟️ 行前搶票與確認時間軸</h3>
          <p class="card-subtitle">依建議時間排序・支援勾選同步與一鍵加入 Google 日曆提醒</p>
        </div>
        <span class="badge ${doneTodoCnt === activeTodos.length ? 'badge-sage' : 'badge-coral'}">${doneTodoCnt} / ${activeTodos.length}</span>
      </div>
      <div class="todo-timeline-list">
        ${activeTodos
          .map((td) => {
            const dLeft = daysUntil(td.dueDate);
            const dueBadge = td.dueDate
              ? dLeft !== null && dLeft >= 0
                ? `${td.dueDate}（倒數 ${dLeft} 天）`
                : td.dueDate
              : '';
            const calLink = td.dueDate
              ? buildManualGoogleCalendarUrl({
                  title: `CREM Go! ${td.title}`,
                  date: td.dueDate,
                  description: td.note || ''
                })
              : '';
            return `
              <div class="todo-row ${td.urgent && !td.done ? 'is-urgent' : ''} ${td.done ? 'is-done' : ''}">
                <button type="button" class="itin-compact-check ${td.done ? 'checked' : ''}" data-toggle-todo="${esc(td.id)}" style="margin-top:2px;" title="標記完成">✓</button>
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
                    <span class="badge ${td.urgent && !td.done ? 'badge-alert' : 'badge-cream'}" style="font-size:10.5px;">${esc(td.stage || '待辦')}</span>
                    ${dueBadge ? `<span style="font-size:11px;color:${td.urgent && !td.done ? 'var(--alert-deep)' : 'var(--text-sub)'};font-weight:700;">${esc(dueBadge)}</span>` : ''}
                  </div>
                  <div class="todo-title">${esc(td.title)}</div>
                  ${td.note ? `<div class="todo-note">${esc(td.note)}</div>` : ''}
                </div>
                ${
                  calLink
                    ? `<a class="btn btn-xs btn-outline" href="${esc(calLink)}" target="_blank" rel="noopener" style="flex-shrink:0;">📅 加日曆</a>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `
      : '';

  // Weather Widget HTML
  const spotPills = FUJI_SPOTS.map(
    (s) => `
    <button type="button" class="filter-pill ${ui.selectedWeatherSpot === s.id ? 'active-sage' : ''}" data-weather-spot="${s.id}">
      🗻 ${esc(s.name)} <small style="opacity:0.8">${s.elevation}</small>
    </button>
  `
  ).join('');

  let weatherBodyHtml = '';
  if (ui.weatherLoading && !ui.weatherData) {
    weatherBodyHtml = `<p class="card-subtitle" style="padding:14px 0;">正在從 Open-Meteo 抓取富士山即時天氣預報...</p>`;
  } else if (ui.weatherError && !ui.weatherData) {
    weatherBodyHtml = `
      <div class="card-cream" style="padding:12px;border-radius:14px;margin-top:8px;">
        <p style="margin:0 0 8px;font-size:13px;">${esc(ui.weatherError)}</p>
        <button type="button" class="btn btn-sm btn-primary" id="retryWeatherBtn">🔄 重新抓取天氣</button>
      </div>
    `;
  } else if (ui.weatherData) {
    const w = ui.weatherData;
    const today = w.days[0];
    weatherBodyHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:10px 0 8px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:13px;font-weight:800;">今日富士山露臉參考：</span>
          <span class="weather-vis-chip ${today.visibility.badgeClass}">🗻 ${today.visibility.percent}%（${today.visibility.level}）</span>
        </div>
        <span style="font-size:11.5px;color:var(--text-sub);">${w.fromCache ? '📦 離線快取' : '🟢 即時預報'}・${new Date(w.fetchedAt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      <p style="margin:0 0 10px;font-size:12.5px;color:var(--text-sub);">💡 ${esc(today.visibility.tip)}</p>

      <div class="weather-days-strip">
        ${w.days
          .map(
            (d, idx) => `
          <div class="weather-day-tile ${idx === 0 ? 'today' : ''}">
            <div style="font-size:12px;font-weight:800;">${d.shortDate} ${d.weekday}</div>
            <div style="font-size:24px;line-height:1.1;">${d.icon}</div>
            <div style="font-size:11.5px;color:var(--text-sub);">${d.label}</div>
            <div class="temp-big">${d.tempMax}° <span style="font-size:14px;color:var(--text-sub);font-weight:700;">/${d.tempMin}°</span></div>
            <div style="font-size:11px;color:var(--text-sub);">☔ ${d.rainProb}%・💨 ${d.windMax}km/h</div>
            <div style="font-size:11px;color:var(--text-sub);">☁️ 雲量 ${d.cloudMean}%</div>
            <span class="weather-vis-chip ${d.visibility.badgeClass}">🗻 ${d.visibility.percent}%</span>
          </div>
        `
          )
          .join('')}
      </div>

      ${
        w.advice
          ? `
        <div class="weather-advice-box">
          <div style="font-weight:800;color:var(--text-main);">🧥 親子洋蔥式穿衣建議（未來 7 天溫差最大 ${w.advice.maxDiff}°C）</div>
          <div><strong>大人：</strong>${esc(w.advice.adult)}</div>
          <div><strong>小孩：</strong>${esc(w.advice.child)}</div>
          <div class="pill-row" style="margin-top:2px;">
            ${w.advice.gear.map((g) => `<span class="badge badge-coral">✓ ${esc(g)}</span>`).join('')}
          </div>
        </div>
      `
          : ''
      }
    `;
  }

  const seasonalHtml = seasonal
    ? `
    <div class="seasonal-box">
      <div style="font-weight:800;margin-bottom:4px;">📅 出發日在 ${seasonal.diffDays} 天後・富士山季節氣候提醒</div>
      <div><strong>${esc(seasonal.seasonTitle)}</strong>｜${esc(seasonal.tempRange)}</div>
      <div style="margin-top:3px;">${esc(seasonal.tips)}</div>
    </div>
  `
    : '';

  // Car Rental Collapsible Card (Lives cleanly on Home!)
  const carCalSlots = buildCarRentalCalendarSlots(car);
  const carCalBarHtml = renderCalendarSyncBar({
    entityType: 'carRental',
    entityId: 'car',
    entity: car,
    slots: carCalSlots
  });
  const carCancelDays = daysUntil(car.freeCancelDate);
  const carCancelBadgeHtml = car.freeCancelDate
    ? `<div style="margin-top:6px;"><span class="badge ${carCancelDays !== null && carCancelDays >= 0 && carCancelDays <= 7 ? 'badge-alert' : 'badge-amber'}">🚗 免費取消截止：${esc(car.freeCancelDate)}${carCancelDays !== null && carCancelDays >= 0 ? `（剩 ${carCancelDays} 天）` : ''}</span></div>`
    : '';

  const carInnerHtml = `
    <div class="card" id="homeCarRentalCard">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <button type="button" class="collapsible-header" id="toggleCarRentalBtn">
          <div>
            <h3 class="card-title">🚗 租車自駕資訊卡</h3>
            <p class="card-subtitle">${esc(car.company || '尚未填寫租車公司')}・${esc(car.fuelType || 'Regular 紅槍')}</p>
          </div>
          <span class="chevron-icon ${ui.carRentalExpanded ? 'open' : ''}">▼</span>
        </button>
        <button type="button" class="btn btn-xs btn-cream" id="editCarRentalBtn">編輯</button>
      </div>
      ${carCancelBadgeHtml}
      ${carCalBarHtml}

      ${
        ui.carRentalExpanded
          ? `
        <div style="margin-top:12px;display:flex;flex-direction:column;gap:9px;">
          <div class="info-grid-2">
            <div class="info-kv">
              <div class="info-kv-label">租車公司／車款</div>
              <div class="info-kv-value">${esc(car.company || '—')}<br><small style="color:var(--text-sub);">${esc(car.carModel || '')}</small></div>
            </div>
            <div class="info-kv">
              <div class="info-kv-label">預約編號</div>
              <div class="info-kv-value" style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span>${esc(car.bookingRef || '—')}</span>
                ${car.bookingRef ? `<button type="button" class="btn btn-xs btn-outline" data-copy="${esc(car.bookingRef)}" data-copy-label="租車編號">複製</button>` : ''}
              </div>
            </div>
            <div class="info-kv">
              <div class="info-kv-label">取車門市＆時間</div>
              <div class="info-kv-value">${esc(car.pickupTime || '—')}<br><small style="color:var(--text-sub);">${esc(car.pickupBranch || '')}</small></div>
            </div>
            <div class="info-kv">
              <div class="info-kv-label">還車門市＆時間</div>
              <div class="info-kv-value">${esc(car.returnTime || '—')}<br><small style="color:var(--text-sub);">${esc(car.returnBranch || '')}</small></div>
            </div>
          </div>

          <div class="info-kv" style="background:var(--alert-soft);border:1px solid rgba(217,107,107,0.3);">
            <div class="info-kv-label" style="color:var(--alert-deep);">⛽ 油種提醒（切勿加錯！）</div>
            <div class="info-kv-value" style="color:var(--alert-deep);">${esc(car.fuelType || 'Regular 紅槍無鉛汽油')}</div>
          </div>

          <div class="info-kv">
            <div class="info-kv-label">🛣️ ETC／CEP／高速公路過路費備忘</div>
            <div class="info-kv-value" style="font-weight:600;">${esc(car.etcNote || '尚未填寫')}</div>
          </div>

          <div class="info-kv" style="background:${car.childSeatConfirmed ? 'var(--sage-soft)' : 'var(--amber-soft)'};">
            <div class="info-kv-label">👶 兒童汽座／增高墊預約確認</div>
            <div class="info-kv-value">${car.childSeatConfirmed ? '✅ 已預約確認' : '⚠️ 尚未確認'}・${esc(car.childSeatDetail || '')}</div>
          </div>

          <div class="info-kv" style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <div class="info-kv-label">🆘 緊急道路救援電話</div>
              <div class="info-kv-value">${esc(car.emergencyPhone || 'JAF #8139')}</div>
            </div>
            ${
              car.emergencyPhone
                ? `<button type="button" class="btn btn-xs btn-alert" data-copy="${esc(car.emergencyPhone.split('（')[0].trim())}" data-copy-label="道路救援電話">複製電話</button>`
                : ''
            }
          </div>
        </div>
      `
          : ''
      }
      <div style="margin-top:8px;text-align:right;"><span class="swipe-del-hint-tag">← 左滑清除租車提醒</span></div>
    </div>
  `;
  const carHtml = wrapSwipeDeletable({ type: 'carRental', id: 'car', html: carInnerHtml });

  root.innerHTML = `
    <div class="fold-grid">
      <div class="fold-col">
        ${alertHtml}
        ${todayPreviewHtml}
        ${preTripTimelineHtml}
        ${quickHubHtml}
      </div>

      <div class="fold-col">
        <!-- Live Mt. Fuji & Yokohama Weather Card -->
        <div class="card">
          <div class="card-header" style="margin-bottom:8px;">
            <div>
              <h3 class="card-title">🌤️ 沿線即時天氣＆雙寶穿衣建議</h3>
              <p class="card-subtitle">富士ヶ嶺・山中湖・御殿場・南足柄・橫濱・幕張（Open-Meteo）</p>
            </div>
            <button type="button" class="btn btn-xs btn-cream" id="refreshWeatherBtn">🔄 更新</button>
          </div>
          <div class="scroll-pills">${spotPills}</div>
          ${weatherBodyHtml}
          ${seasonalHtml}
        </div>

        ${carHtml}
      </div>
    </div>
  `;

  // Bind Home Tab Events
  root.querySelector('#homeTodayPreviewCard')?.addEventListener('click', () => {
    ui.selectedDay = previewDay;
    renderItineraryTab();
    switchTab('itinerary');
  });
  root.querySelector('#homeGoItinBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    ui.selectedDay = previewDay;
    renderItineraryTab();
    switchTab('itinerary');
  });
  root.querySelector('#homeGoPlannerBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    switchTab('planner');
  });
  root.querySelector('#homeEditTripBtn')?.addEventListener('click', () => openTripInfoModal());
  root.querySelector('#homeSosQuickBtn')?.addEventListener('click', () => activateGlobalSos());
  root.querySelector('#homePlannerQuickBtn')?.addEventListener('click', () => switchTab('planner'));
  root.querySelector('#homeSakuraQuickBtn')?.addEventListener('click', () => switchTab('hub', { hubSub: 'sakura' }));

  root.querySelectorAll('[data-toggle-todo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const td = (state.preTripTodos || []).find((x) => x.id === btn.dataset.toggleTodo);
      if (td) {
        td.done = !td.done;
        td.updatedAt = nowIso();
        commitState(true);
        showToast(td.done ? '✅ 已完成此行前項目' : '已重新標記為待辦');
      }
    });
  });

  root.querySelectorAll('[data-jump-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      const tab = el.dataset.jumpTab;
      const scrollId = el.dataset.jumpId;
      switchTab(tab);
      setTimeout(() => {
        const target = document.getElementById(scrollId);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    });
  });

  root.querySelectorAll('[data-weather-spot]').forEach((btn) => {
    btn.addEventListener('click', () => loadWeather(btn.dataset.weatherSpot, false));
  });

  root.querySelector('#refreshWeatherBtn')?.addEventListener('click', () => loadWeather(ui.selectedWeatherSpot, true));
  root.querySelector('#retryWeatherBtn')?.addEventListener('click', () => loadWeather(ui.selectedWeatherSpot, true));

  root.querySelector('#toggleCarRentalBtn')?.addEventListener('click', () => {
    ui.carRentalExpanded = !ui.carRentalExpanded;
    renderHomeTab();
  });
  root.querySelector('#editCarRentalBtn')?.addEventListener('click', () => openCarRentalModal());

  bindCommonCopyAndMapcode(root);
  bindSwipeDeleteHandlers(root);
}

/* ==========================================================================
   TAB 2: 正式行程頁（預設「極簡大表」／「細項」切換＋即時路線方案切換＋點擊看細項抽屜）
   ========================================================================== */
function getShortCategoryLabel(cat) {
  const map = {
    親子景點: '景點',
    親子美食: '美食',
    母嬰採買: '採買',
    逛街採買: '逛街',
    自駕交通: '交通',
    休息補給: '補給',
    住宿休息: '住宿'
  };
  return map[cat] || (cat ? String(cat).slice(0, 4) : '行程');
}

function getItemBusinessAlertLevel(item) {
  if (item.aiStatus === 'danger') return 'danger';
  if (item.aiStatus === 'warn') return 'warn';
  const text = `${item.statusReason || ''} ${item.closedDays || ''} ${item.notes || ''}`;
  if (/公休|休館|休業|當日公休/.test(text) && !/無休|年中無休|營業正常/.test(text)) {
    return item.aiStatus === 'ok' ? '' : 'warn';
  }
  return '';
}

function openItineraryDetailDrawer(item) {
  if (!item) return;
  const activeTags = FAMILY_TAGS.filter((t) => item.tags?.[t.key]);
  const alertLvl = getItemBusinessAlertLevel(item);
  const transport = getDayTransportMeta(item.day);
  const hasHoursInfo = Boolean(item.businessHours || item.closedDays || item.lastOrderOrEntry || item.reservationRequired || item.statusReason);

  openModal(
    `${item.time || '--:--'}  ${item.title}`,
    `
    <div style="display:flex;flex-direction:column;gap:11px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="badge badge-coral">Day ${item.day}・${esc(formatDayDate(item.day) || '')}</span>
          <span class="badge ${transport.badgeClass}">${transport.icon} ${esc(transport.label)}</span>
          <span class="badge badge-cream">${esc(item.category || '行程')}</span>
          ${item.visited ? `<span class="badge badge-sage">已造訪</span>` : ''}
        </div>
        <button type="button" class="btn btn-xs ${item.visited ? 'btn-sage' : 'btn-outline'}" id="drawerToggleVisitedBtn">
          ${item.visited ? '✓ 已造訪' : '標記已造訪'}
        </button>
      </div>

      ${
        hasHoursInfo
          ? `
        <div class="detail-drawer-kv" style="${alertLvl === 'danger' ? 'background:var(--alert-soft);border-color:rgba(217,107,107,0.45);' : alertLvl === 'warn' ? 'background:var(--amber-soft);border-color:#EBD6B2;' : ''}">
          <div class="detail-drawer-label">營業時間與公休提醒</div>
          ${item.statusReason ? `<div style="font-weight:700;color:${alertLvl === 'danger' ? 'var(--alert-deep)' : alertLvl === 'warn' ? 'var(--amber-text)' : 'var(--sage-deep)'};">${esc(item.statusReason)}</div>` : ''}
          ${item.businessHours ? `<div>營業：${esc(item.businessHours)}</div>` : ''}
          ${item.closedDays ? `<div>公休：${esc(item.closedDays)}</div>` : ''}
          ${item.lastOrderOrEntry ? `<div>最後入場 / L.O.：${esc(item.lastOrderOrEntry)}</div>` : ''}
          ${item.reservationRequired ? `<div>預約需求：${esc(item.reservationRequired)}</div>` : ''}
        </div>
      `
          : ''
      }

      <div class="detail-drawer-kv">
        <div class="detail-drawer-label">地址與導航</div>
        <div>${esc(item.address || '尚未填寫地址')}</div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:6px;">
          ${
            transport.showMapCode
              ? `<div class="mapcode-box" style="padding:4px 9px;">
                  <span class="mapcode-label">MapCode</span>
                  <span class="mapcode-val" style="font-size:15px;">${esc(item.mapCode || '未設定')}</span>
                  ${item.mapCode ? `<button type="button" class="btn btn-xs btn-primary" id="drawerCopyMcBtn">複製</button>` : ''}
                </div>`
              : ''
          }
          <a class="btn btn-xs btn-sage" href="${esc(getGoogleMapsUrl({ ...item, name: item.title }))}" target="_blank" rel="noopener">Google Maps 導航</a>
        </div>
      </div>

      ${
        item.parking || activeTags.length > 0
          ? `
        <div class="detail-drawer-kv">
          <div class="detail-drawer-label">${transport.showMapCode ? '停車與親子設施' : '移動交通與親子設施'}</div>
          ${item.parking ? `<div>${transport.showMapCode ? '停車' : '交通'}：${esc(item.parking)}</div>` : ''}
          ${
            activeTags.length > 0
              ? `<div class="pill-row" style="margin-top:4px;">${activeTags.map((t) => `<span class="badge badge-sage">${t.icon} ${t.label}</span>`).join('')}</div>`
              : ''
          }
        </div>
      `
          : ''
      }

      ${
        item.notes
          ? `
        <div class="detail-drawer-kv">
          <div class="detail-drawer-label">備註筆記</div>
          <div style="white-space:pre-wrap;color:var(--text-main);">${esc(item.notes)}</div>
        </div>
      `
          : ''
      }

      <div class="form-row-2" style="margin-top:4px;">
        <button type="button" class="btn btn-cream" id="drawerEditItinBtn">編輯此行程</button>
        <button type="button" class="btn btn-outline" id="drawerDelItinBtn" style="color:var(--alert-deep);border-color:rgba(217,107,107,0.45);">刪除此行程</button>
      </div>
    </div>
  `,
    (body) => {
      body.querySelector('#drawerCopyMcBtn')?.addEventListener('click', () => copyText(item.mapCode, 'MapCode'));
      body.querySelector('#drawerToggleVisitedBtn')?.addEventListener('click', () => {
        item.visited = !item.visited;
        item.updatedAt = nowIso();
        commitState(true);
        openItineraryDetailDrawer(item);
      });
      body.querySelector('#drawerEditItinBtn')?.addEventListener('click', () => {
        openItineraryModal(item);
      });
      body.querySelector('#drawerDelItinBtn')?.addEventListener('click', () => {
        if (confirm(`確定要刪除行程「${item.title}」嗎？`)) {
          item.deleted = true;
          item.updatedAt = nowIso();
          commitState(true);
          closeModal();
          showToast(`已刪除行程「${item.title}」`);
        }
      });
    }
  );
}

function renderItineraryTab() {
  const root = document.getElementById('itineraryRoot');
  if (!root) return;

  // 保底快照：在任何重繪前先記錄天數列與所有橫向方案列的 scrollLeft
  const hSnap = snapshotHorizontalScrolls(root);

  const totalDays = getTripTotalDays();
  if (ui.selectedDay > totalDays) ui.selectedDay = totalDays;

  const dayItems = (state.itinerary || [])
    .filter((i) => !i.deleted && Number(i.day) === ui.selectedDay)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

  const visitedCount = dayItems.filter((i) => i.visited).length;
  const isCompact = ui.itineraryViewMode !== 'detail';
  const dayTransport = getDayTransportMeta(ui.selectedDay);

  // Active branches for instant route switching directly on Itinerary page
  const activeBranches = (state.routePlanner?.branches || [])
    .filter((b) => !b.deleted && Array.isArray(b.plans) && b.plans.length > 0)
    .sort((a, b) => (Number(a.afterDay) || 0) - (Number(b.afterDay) || 0));

  const matchingBranch = activeBranches.find(
    (b) => Array.isArray(b.targetDays) && b.targetDays.map(Number).includes(ui.selectedDay)
  );
  const branchesToShow = matchingBranch ? [matchingBranch] : activeBranches;

  const quickRouteBarHtml =
    branchesToShow.length > 0
      ? `
      <div class="itin-route-quick-bar">
        ${branchesToShow
          .map((br) => {
            const daysText = (br.targetDays || []).map((d) => `D${d}`).join('・');
            return `
              <div class="itin-route-quick-row">
                <span class="itin-route-quick-label">${esc(daysText)} 方案</span>
                <div class="scroll-pills" data-hscroll-key="itin-plan-${esc(br.id)}" style="flex:1;min-width:0;padding-bottom:0;">
                  ${br.plans
                    .map((p) => {
                      const isSel = p.id === br.selectedPlanId;
                      const col = p.colorTag || '#E8927C';
                      const shortName = (p.title || '').replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '').slice(0, 6);
                      return `
                        <button
                          type="button"
                          class="itin-plan-chip ${isSel ? 'active' : ''}"
                          style="${isSel ? `background:${col};` : ''}"
                          data-quick-switch-branch="${esc(br.id)}"
                          data-quick-switch-plan="${esc(p.id)}"
                          title="${esc(p.title)}"
                        >
                          <span>${esc(p.code)}</span>
                          <span style="opacity:${isSel ? '0.92' : '0.72'};font-size:11px;">${esc(shortName)}</span>
                        </button>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `
      : '';

  // Day Selector Signature — 只要天數與日期未變，切換天數時絕不重建天數列 DOM
  const daysMetaList = Array.from({ length: totalDays }, (_, i) => {
    const d = i + 1;
    return { day: d, label: formatDayDate(d) || `第 ${d} 天` };
  });
  const daySig = daysMetaList.map((m) => `${m.day}:${m.label}`).join('|');

  // Empty state or Compact / Detail list
  let itinBodyHtml = '';
  if (dayItems.length === 0) {
    itinBodyHtml = `
      <div class="card card-cream" style="text-align:center;padding:28px 16px;">
        <div style="font-weight:700;margin-bottom:4px;">Day ${ui.selectedDay} 尚未安排行程</div>
        <p class="card-subtitle" style="margin-bottom:14px;">可新增單筆行程、使用 AI 評估加入，或從上方快速套用路線方案。</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-ai-sparkle" data-ai-eval-itin="${ui.selectedDay}">✨ AI 評估加入</button>
          <button type="button" class="btn btn-primary" data-add-itin-day="${ui.selectedDay}">＋ 新增行程</button>
          <button type="button" class="btn btn-sage" id="emptyGoPlannerBtn">前往預排</button>
        </div>
      </div>
    `;
  } else if (isCompact) {
    // 極簡大表模式（預設）：單行緊湊列表＋點擊展開細項抽屜＋保留兩段式左滑刪除
    itinBodyHtml = `
      <div class="itin-compact-list">
        ${dayItems
          .map((item) => {
            const alertLvl = getItemBusinessAlertLevel(item);
            const rowHtml = `
              <div class="itin-compact-row ${item.visited ? 'visited' : ''}" data-open-itin-detail="${esc(item.id)}">
                <button type="button" class="itin-compact-check ${item.visited ? 'checked' : ''}" data-toggle-visited="${esc(item.id)}" title="標記已造訪">✓</button>
                <span class="itin-compact-time">${esc(item.time || '--:--')}</span>
                <div class="itin-compact-title-wrap">
                  ${alertLvl ? `<span class="itin-status-dot ${alertLvl}" title="${alertLvl === 'danger' ? '營業警示（可能公休）' : '營業提醒（請留意時間）'}"></span>` : ''}
                  <span class="itin-compact-title">${esc(item.title)}</span>
                </div>
                <span class="itin-compact-cat">${esc(getShortCategoryLabel(item.category))}</span>
                <span class="itin-compact-arrow" aria-hidden="true">›</span>
              </div>
            `;
            return wrapSwipeDeletable({ type: 'itinerary', id: item.id, rowMode: true, html: rowHtml });
          })
          .join('')}
      </div>
      <div style="text-align:right;font-size:11.5px;color:var(--text-muted);padding:2px 4px;">
        點擊任一列看細項與導航・左滑兩段式刪除
      </div>
    `;
  } else {
    // 細項模式：完整展開卡片內容（保留兩段式左滑刪除）
    itinBodyHtml = `
      <div class="itin-timeline-list">
        ${dayItems
          .map((item) => {
            const activeTags = FAMILY_TAGS.filter((t) => item.tags?.[t.key]);
            const alertLvl = getItemBusinessAlertLevel(item);
            const cardHtml = `
            <article class="itin-card ${item.visited ? 'visited' : ''}">
              <div class="itin-top">
                <div class="itin-time-col">
                  <span class="itin-time-pill">${esc(item.time || '--:--')}</span>
                  <span class="badge badge-cream">${esc(item.category || '行程')}</span>
                  ${alertLvl ? `<span class="itin-status-dot ${alertLvl}"></span>` : ''}
                </div>
                <button type="button" class="check-circle ${item.visited ? 'checked' : ''}" data-toggle-visited="${esc(item.id)}" title="標記已造訪">✓</button>
              </div>

              <h4 class="itin-title">${esc(item.title)}</h4>
              ${item.businessHours || item.closedDays ? `<div style="font-size:12.2px;color:var(--amber-text);margin-bottom:5px;">營業：${esc(item.businessHours || '—')}｜公休：${esc(item.closedDays || '—')}</div>` : ''}
              ${item.address ? `<div style="font-size:12.5px;color:var(--text-sub);margin-bottom:5px;">${esc(item.address)}</div>` : ''}
              ${item.parking ? `<div style="font-size:12.5px;color:var(--text-main);margin-bottom:5px;">${dayTransport.showMapCode ? '停車' : '交通'}：${esc(item.parking)}</div>` : ''}
              ${item.notes ? `<p style="margin:0 0 8px;font-size:12.8px;color:var(--text-sub);">${esc(item.notes)}</p>` : ''}

              ${
                activeTags.length > 0
                  ? `<div class="pill-row" style="margin-bottom:8px;">
                      ${activeTags.map((t) => `<span class="badge badge-sage">${t.icon} ${t.label}</span>`).join('')}
                     </div>`
                  : ''
              }

              <div class="itin-actions">
                ${
                  dayTransport.showMapCode
                    ? `<div class="mapcode-box">
                        <span class="mapcode-label">MapCode</span>
                        <span class="mapcode-val">${esc(item.mapCode || '未設定')}</span>
                        ${
                          item.mapCode
                            ? `<button type="button" class="btn btn-xs btn-primary" data-copy="${esc(item.mapCode)}" data-copy-label="MapCode">複製</button>`
                            : ''
                        }
                        <button type="button" class="btn btn-xs btn-ghost" data-quick-mapcode="itinerary" data-item-id="${esc(item.id)}" title="校正編輯 MapCode">編輯</button>
                      </div>`
                    : ''
                }

                <a class="btn btn-xs btn-sage" href="${esc(getGoogleMapsUrl({ ...item, name: item.title }))}" target="_blank" rel="noopener">Google 導航</a>
                <button type="button" class="btn btn-xs btn-cream" data-edit-itin="${esc(item.id)}">編輯</button>
                <span class="swipe-del-hint-tag" style="margin-left:auto;">← 左滑刪除</span>
              </div>
            </article>
            `;
            return `
          <div class="itin-timeline-item ${item.visited ? 'is-visited' : ''}">
            ${wrapSwipeDeletable({ type: 'itinerary', id: item.id, html: cardHtml })}
          </div>
        `;
          })
          .join('')}
      </div>
    `;
  }

  // 1) 初始化持久骨架（僅首次建立，避免切換天數時銷毀上方天數捲動列）
  let dayScrollEl = root.querySelector('#itinDayScroll');
  if (!dayScrollEl) {
    root.innerHTML = `
      <div class="fold-grid fold-grid-itin">
        <div class="itin-slim-bar">
          <div class="itin-route-strip">
            <div class="itin-view-toggle" role="group" aria-label="行程檢視模式">
              <button type="button" class="itin-view-btn" data-itin-view="compact">大表</button>
              <button type="button" class="itin-view-btn" data-itin-view="detail">細項</button>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-xs btn-ai-sparkle" id="itinBarAiEvalBtn">✨ AI 加入</button>
              <button type="button" class="btn btn-xs btn-primary" id="itinBarAddBtn">＋ 新增</button>
            </div>
          </div>

          <div class="scroll-pills" id="itinDayScroll" data-hscroll-key="itin-days"></div>

          <div id="itinQuickRouteSlot"></div>

          <div id="itinMetaRow" style="font-size:12px;color:var(--text-sub);display:flex;justify-content:space-between;align-items:center;"></div>
        </div>

        <div class="fold-col" id="itinBodySlot"></div>
      </div>
    `;

    dayScrollEl = root.querySelector('#itinDayScroll');

    // 綁定頂部持久按鈕（讀取即時 ui.selectedDay，永不失效）
    root.querySelectorAll('[data-itin-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.itineraryViewMode = btn.dataset.itinView === 'detail' ? 'detail' : 'compact';
        try {
          localStorage.setItem(ITIN_VIEW_KEY, ui.itineraryViewMode);
        } catch {
          // ignore
        }
        renderItineraryTab();
      });
    });

    root.querySelector('#itinBarAiEvalBtn')?.addEventListener('click', () => {
      openAiPlannerModal({
        targetMode: 'itinerary',
        defaultDay: ui.selectedDay
      });
    });

    root.querySelector('#itinBarAddBtn')?.addEventListener('click', () => {
      openItineraryModal(null, ui.selectedDay);
    });

    // 天數點擊使用事件委派，不需每次重綁
    dayScrollEl.addEventListener('click', (e) => {
      const addBtn = e.target.closest('#addExtraDayBtn');
      if (addBtn) {
        const currentTotal = getTripTotalDays();
        const newDay = currentTotal + 1;
        if (state.tripInfo.startDate) {
          const d = new Date(`${state.tripInfo.startDate}T00:00:00Z`);
          d.setUTCDate(d.getUTCDate() + newDay - 1);
          state.tripInfo.endDate = d.toISOString().slice(0, 10);
          state.tripInfo.updatedAt = nowIso();
        }
        ui.selectedDay = newDay;
        commitState(true);
        showToast(`已新增 Day ${newDay}`);
        return;
      }

      const dayBtn = e.target.closest('[data-select-day]');
      if (dayBtn) {
        const nextDay = Number(dayBtn.dataset.selectDay);
        if (nextDay && nextDay !== ui.selectedDay) {
          ui.selectedDay = nextDay;
          renderItineraryTab();
        }
      }
    });

    bindHorizontalScrollTracking(root);
  }

  // 2) 更新檢視模式切換鈕的 active 狀態
  root.querySelectorAll('[data-itin-view]').forEach((btn) => {
    const active = (btn.dataset.itinView === 'detail') === !isCompact;
    btn.classList.toggle('active', active);
  });

  // 3) 只有天數增減或日期變動時才重建天數列 DOM，一般切換天數僅切換 .active 樣式（零彈回）
  if (dayScrollEl.dataset.daysSig !== daySig) {
    dayScrollEl.innerHTML = `
      ${daysMetaList
        .map(
          (m) => `
        <button type="button" class="day-tab-btn ${ui.selectedDay === m.day ? 'active' : ''}" data-select-day="${m.day}">
          <span class="day-tab-num">Day ${m.day}</span>
          <span class="day-tab-date">${esc(m.label)}</span>
        </button>
      `
        )
        .join('')}
      <button type="button" class="day-tab-btn" id="addExtraDayBtn" style="border-style:dashed;">
        <span class="day-tab-num">＋</span>
        <span class="day-tab-date">加一天</span>
      </button>
    `;
    dayScrollEl.dataset.daysSig = daySig;
  } else {
    dayScrollEl.querySelectorAll('[data-select-day]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.selectDay) === ui.selectedDay);
    });
  }

  // 保底立刻同步還原天數列 scrollLeft；若被選中的天數按鈕被邊緣截斷才平滑微調置中
  restoreHorizontalScrolls(dayScrollEl.parentElement, hSnap, {
    activeSelector: '.day-tab-btn.active',
    adjustActive: true
  });

  // 4) 局部更新方案快速切換列，並同步還原其橫向捲動位置（避免點 Plan D/E 時跳回 Plan A）
  const quickRouteSlot = root.querySelector('#itinQuickRouteSlot');
  if (quickRouteSlot) {
    const quickSnap = snapshotHorizontalScrolls(quickRouteSlot);
    Object.assign(hSnap, quickSnap);
    quickRouteSlot.innerHTML = quickRouteBarHtml;
    restoreHorizontalScrolls(quickRouteSlot, hSnap, {
      activeSelector: '.itin-plan-chip.active',
      adjustActive: true
    });

    quickRouteSlot.querySelectorAll('[data-quick-switch-branch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const brId = btn.dataset.quickSwitchBranch;
        const planId = btn.dataset.quickSwitchPlan;
        const br = (state.routePlanner?.branches || []).find((b) => b.id === brId && !b.deleted);
        const pl = br?.plans?.find((p) => p.id === planId);
        if (!br || !pl) return;
        if (br.selectedPlanId === pl.id) {
          showToast(`目前已套用 ${pl.code}：${pl.title}`);
          return;
        }
        br.selectedPlanId = pl.id;
        br.updatedAt = nowIso();
        state.routePlanner.updatedAt = nowIso();
        applyRoutePlannerToItinerary(state);
        if (Array.isArray(br.targetDays) && br.targetDays.length > 0 && !br.targetDays.map(Number).includes(ui.selectedDay)) {
          ui.selectedDay = Number(br.targetDays[0]);
        }
        commitState(true);
        showToast(`已切換為 ${pl.code}（${pl.title}）並同步至行程表`);
      });
    });
  }

  // 5) 局部更新當日統計列（含當日移動方式：自駕 / 橫濱電車計程車 / 包車送機）
  const metaRow = root.querySelector('#itinMetaRow');
  if (metaRow) {
    metaRow.innerHTML = `
      <span style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <span>Day ${ui.selectedDay}・${esc(formatDayDate(ui.selectedDay) || '')}</span>
        <span class="badge ${dayTransport.badgeClass}" style="font-size:11px;">${dayTransport.icon} ${esc(dayTransport.label)}</span>
      </span>
      <span>已造訪 <strong>${visitedCount} / ${dayItems.length}</strong> 站</span>
    `;
  }

  // 6) 局部更新行程列表主體
  const bodySlot = root.querySelector('#itinBodySlot');
  if (bodySlot) {
    bodySlot.innerHTML = itinBodyHtml;

    bodySlot.querySelector('#emptyGoPlannerBtn')?.addEventListener('click', () => switchTab('planner'));

    bodySlot.querySelectorAll('[data-add-itin-day]').forEach((btn) => {
      btn.addEventListener('click', () => openItineraryModal(null, Number(btn.dataset.addItinDay)));
    });

    bodySlot.querySelectorAll('[data-ai-eval-itin]').forEach((btn) => {
      btn.addEventListener('click', () =>
        openAiPlannerModal({
          targetMode: 'itinerary',
          defaultDay: Number(btn.dataset.aiEvalItin) || ui.selectedDay
        })
      );
    });

    bodySlot.querySelectorAll('[data-toggle-visited]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const item = state.itinerary.find((i) => i.id === btn.dataset.toggleVisited);
        if (item) {
          item.visited = !item.visited;
          item.updatedAt = nowIso();
          commitState(true);
          showToast(item.visited ? `已造訪「${item.title}」` : `已取消造訪標記`);
        }
      });
    });

    bodySlot.querySelectorAll('[data-open-itin-detail]').forEach((row) => {
      row.addEventListener('click', () => {
        const item = state.itinerary.find((i) => i.id === row.dataset.openItinDetail);
        if (item) openItineraryDetailDrawer(item);
      });
    });

    bodySlot.querySelectorAll('[data-edit-itin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.itinerary.find((i) => i.id === btn.dataset.editItin);
        if (item) openItineraryModal(item);
      });
    });

    bindCommonCopyAndMapcode(bodySlot);
    bindSwipeDeleteHandlers(bodySlot);
  }
}

/* ==========================================================================
   TAB 3: 行程預排（動態樹枝圖＋無限多方案 Plan A/B/C/D/E…＋左右手滑＋一鍵套用）
   ========================================================================== */
function setBranchPlanById(branchId, planId) {
  const branches = state.routePlanner?.branches || [];
  const br = branches.find((b) => b.id === branchId && !b.deleted);
  if (!br || !Array.isArray(br.plans)) return;
  const target = br.plans.find((p) => p.id === planId);
  if (!target || br.selectedPlanId === target.id) return;
  br.selectedPlanId = target.id;
  br.updatedAt = nowIso();
  state.routePlanner.updatedAt = nowIso();
  commitState(true);
  showToast(`🌿 已切換為 ${target.code}：${target.title}`);
}

function buildDynamicForkSvg(plans, activeIdx) {
  const count = Math.max(1, plans.length);
  const activePlan = plans[activeIdx] || plans[0];
  const activeColor = activePlan?.colorTag || '#E8927C';

  // 若方案數 <= 6 畫出全部均分分支曲線；若 > 6 則顯示 6 條代表扇形並把目前選中對應至比例位置
  const fanCount = Math.min(count, 6);
  const activeFanIdx =
    count <= 6
      ? activeIdx
      : Math.round((activeIdx / Math.max(1, count - 1)) * (fanCount - 1));

  const getX = (i, total) => {
    if (total === 1) return 200;
    const minX = 48;
    const maxX = 352;
    return Math.round(minX + ((maxX - minX) * i) / (total - 1));
  };

  let inactivePaths = '';
  let inactiveDots = '';
  let activePath = '';
  let activeDot = '';

  for (let i = 0; i < fanCount; i++) {
    const x = getX(i, fanCount);
    const d = `M 200 0 C 200 28, ${x} 16, ${x} 54`;
    if (i === activeFanIdx) {
      activePath = `<path class="fork-path is-active" d="${d}" style="stroke:${activeColor};" />`;
      activeDot = `<circle cx="${x}" cy="49" r="6" fill="${activeColor}" />`;
    } else {
      inactivePaths += `<path class="fork-path" d="${d}" />`;
      inactiveDots += `<circle cx="${x}" cy="50" r="3.8" fill="#D8CCBC" />`;
    }
  }

  return `
    <div class="tree-fork-svg-wrap" aria-hidden="true">
      <svg class="tree-fork-svg" viewBox="0 0 400 54" preserveAspectRatio="none">
        ${inactivePaths}
        ${activePath}
        <circle cx="200" cy="4" r="5" fill="${activeColor}" />
        ${inactiveDots}
        ${activeDot}
      </svg>
    </div>
  `;
}

function renderPlannerTab() {
  const root = document.getElementById('plannerRoot');
  if (!root) return;

  // 保底快照：保留每個分支「方案膠囊列」原本的橫向捲動位置，點擊後方方案時絕不跳回最左側
  const hSnap = snapshotHorizontalScrolls(root);

  const planner = state.routePlanner || { trunkTitle: 'Day 1 主幹出發', trunkSubtitle: '', branches: [] };
  const activeBranches = (planner.branches || [])
    .filter((b) => !b.deleted)
    .sort((a, b) => (Number(a.afterDay) || 0) - (Number(b.afterDay) || 0));

  const selectedSummaryParts = activeBranches.map((br) => {
    const chosen = getSelectedPlan(br);
    const daysText = (br.targetDays || []).map((d) => `Day ${d}`).join('・');
    return `${daysText} → ${chosen?.code || 'Plan A'}（${chosen?.title || ''}）`;
  });

  const branchesHtml =
    activeBranches.length === 0
      ? `
      <div class="tree-stem-wrap"><div class="tree-stem-line"></div></div>
      <div class="card card-cream" style="text-align:center;padding:24px 16px;">
        <div style="font-size:32px;margin-bottom:6px;">🌿</div>
        <div style="font-weight:800;margin-bottom:4px;">尚未建立分岔路線決策點</div>
        <p class="card-subtitle" style="margin-bottom:12px;">可自由建立「Day X 結束後 → Plan A / B / C / D…」多方案路線！</p>
        <button type="button" class="btn btn-primary" id="emptyAddBranchBtn">＋ 新增第一個分支決策點</button>
      </div>
    `
      : activeBranches
          .map((br, idx) => {
            const plans = Array.isArray(br.plans) && br.plans.length > 0 ? br.plans : [];
            const activeIdx = Math.max(0, plans.findIndex((p) => p.id === br.selectedPlanId));
            const activePlan = plans[activeIdx] || plans[0];
            const activeColor = activePlan?.colorTag || '#E8927C';
            const totalPlans = plans.length;
            const daysTag = (br.targetDays || []).map((d) => `Day ${d}`).join(' → ');
            const slideWidthPct = 100 / Math.max(1, totalPlans);
            const trackTranslatePct = -(activeIdx * slideWidthPct);

            const capsulesHtml = plans
              .map((p, pIdx) => {
                const isSel = pIdx === activeIdx;
                const pColor = p.colorTag || '#E8927C';
                return `
                  <button
                    type="button"
                    class="plan-capsule-btn ${isSel ? 'active' : ''}"
                    style="${isSel ? `background:${pColor};border-color:${pColor};` : `border-color:var(--border-soft);`}"
                    data-pick-plan-branch="${esc(br.id)}"
                    data-pick-plan-id="${esc(p.id)}"
                  >
                    <span class="plan-capsule-dot" style="background:${isSel ? '#FFFFFF' : pColor};"></span>
                    <span>${esc(p.code)}</span>
                  </button>
                `;
              })
              .join('');

            const slidesHtml = plans
              .map((planObj, pIdx) => {
                const pColor = planObj.colorTag || '#E8927C';
                const items = Array.isArray(planObj.items) ? planObj.items : [];
                const canDelete = totalPlans > 1;
                const planDaysLabel =
                  Array.isArray(planObj.days) && planObj.days.length > 0
                    ? planObj.days.map((d) => `Day ${d}`).join(' → ')
                    : daysTag;

                return `
                  <div class="plan-swipe-slide" style="width:${slideWidthPct}%;">
                    <div class="plan-detail-card" style="border-color:${pColor};">
                      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                        <div style="min-width:0;flex:1;">
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            <span class="badge" style="background:${pColor};color:#FFFFFF;">${esc(planObj.code)}</span>
                            ${planObj.badge ? `<span class="badge badge-cream">${esc(planObj.badge)}</span>` : ''}
                          </div>
                          <h4 style="margin:6px 0 3px;font-size:16px;font-weight:900;">${esc(planObj.title)}</h4>
                        </div>
                        <div style="display:flex;gap:5px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-xs btn-ai-sparkle" data-ai-eval-plan-branch="${esc(br.id)}" data-ai-eval-plan-id="${esc(planObj.id)}" data-ai-eval-plan-day="${planObj.days?.[0] || br.targetDays?.[0] || 2}" title="用 AI 評估景點並加入此方案">✨ AI 加入</button>
                          <button type="button" class="btn btn-xs btn-cream" data-edit-plan-branch="${esc(br.id)}" data-edit-plan-id="${esc(planObj.id)}">✏️ 編輯</button>
                          <button type="button" class="btn btn-xs btn-outline" data-clone-plan-branch="${esc(br.id)}" data-clone-plan-id="${esc(planObj.id)}" title="複製此方案微調成新方案">📄 複製</button>
                          ${
                            canDelete
                              ? `<button type="button" class="btn btn-xs btn-ghost" data-del-plan-branch="${esc(br.id)}" data-del-plan-id="${esc(planObj.id)}" title="刪除此方案">🗑️</button>`
                              : ''
                          }
                        </div>
                      </div>

                      ${planObj.summary ? `<p style="margin:4px 0 6px;font-size:12.8px;color:var(--text-sub);">${esc(planObj.summary)}</p>` : ''}

                      <div class="downstream-chain" style="border-left:4px solid ${pColor};">
                        <span>🔗 銜接天數：</span>
                        <span style="color:var(--text-main);">${esc(planObj.downstreamPath || planDaysLabel)}</span>
                      </div>

                      <div style="display:flex;flex-direction:column;gap:6px;">
                        ${
                          items.length === 0
                            ? `<div style="font-size:12.5px;color:var(--text-muted);padding:6px 0;">此方案尚未填入行程站點，點擊右上「✏️ 編輯」即可新增。</div>`
                            : items
                                .map((it, itemIdx) =>
                                  wrapSwipeDeletable({
                                    type: 'plan-item',
                                    id: `${br.id}::${planObj.id}::${itemIdx}`,
                                    compact: true,
                                    stopParent: true,
                                    html: `
                              <div style="display:flex;align-items:center;gap:7px;font-size:12.6px;background:var(--bg-page);padding:8px 10px;border-radius:10px;">
                                <span class="badge" style="background:${pColor}22;color:var(--text-main);border:1px solid ${pColor}66;font-size:10.5px;">D${it.day} ${esc(it.time || '')}</span>
                                <span style="font-weight:700;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.title)}</span>
                                <span class="swipe-del-hint-tag">←</span>
                              </div>
                            `
                                  })
                                )
                                .join('')
                        }
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('');

            const prevPlan = activeIdx > 0 ? plans[activeIdx - 1] : null;
            const nextPlan = activeIdx < totalPlans - 1 ? plans[activeIdx + 1] : null;

            return `
          <div class="tree-branch-section">
            <div class="tree-stem-wrap">
              <div class="tree-stem-line" style="background:${activeColor};"></div>
            </div>

            <!-- Decision Fork Node -->
            <div class="tree-decision-node" style="border-color:${activeColor};">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                <div>
                  <span class="badge" style="background:${activeColor}24;color:var(--text-main);border:1px solid ${activeColor}80;">
                    🌿 分岔決策 #${idx + 1}・Day ${br.afterDay} 結束後（共 ${totalPlans} 套方案）
                  </span>
                  <h4 style="margin:5px 0 2px;font-size:15.5px;font-weight:900;">${esc(br.decisionTitle)}</h4>
                  <p style="margin:0;font-size:12.3px;color:var(--text-sub);">${esc(br.decisionSubtitle || '左右手滑或點上方膠囊切換各方案')}</p>
                </div>
                <div style="display:flex;gap:4px;flex-shrink:0;">
                  <button type="button" class="btn btn-xs btn-cream" data-edit-branch-meta="${esc(br.id)}" title="編輯此決策點設定">⚙️</button>
                  <button type="button" class="btn btn-xs btn-ghost" data-del-branch="${esc(br.id)}" title="刪除整個分支">🗑️</button>
                </div>
              </div>
            </div>

            <!-- Dynamic Multi-Plan SVG Curved Fork Connectors -->
            ${buildDynamicForkSvg(plans, activeIdx)}

            <!-- Scrollable Capsule Bar: Plan A | Plan B | Plan C | ... + 新增方案 -->
            <div class="plan-capsule-bar">
              <div class="plan-capsule-scroll" data-hscroll-key="planner-branch-${esc(br.id)}">
                ${capsulesHtml}
              </div>
              <button type="button" class="plan-add-capsule-btn" data-add-plan-branch="${esc(br.id)}">
                ＋ 新增方案
              </button>
            </div>

            <!-- Multi-Slide Touch-Swipeable Stage -->
            <div
              class="plan-swipe-stage"
              data-swipe-branch="${esc(br.id)}"
              data-active-idx="${activeIdx}"
              data-total-plans="${totalPlans}"
            >
              <div
                class="plan-swipe-track"
                style="width:${totalPlans * 100}%;transform:translateX(${trackTranslatePct}%);"
              >
                ${slidesHtml}
              </div>
            </div>

            <!-- Bottom Pagination Dots + Numeric Counter (e.g. 2 / 5) + Prev/Next -->
            <div class="plan-pager-bar">
              <button
                type="button"
                class="btn btn-xs btn-cream"
                ${prevPlan ? `data-pick-plan-branch="${esc(br.id)}" data-pick-plan-id="${esc(prevPlan.id)}"` : 'disabled style="opacity:0.45;cursor:default;"'}
              >
                ‹ 上一方案
              </button>

              <div style="display:flex;align-items:center;gap:8px;">
                <div class="plan-dots">
                  ${plans
                    .map(
                      (p, pIdx) => `
                    <button
                      type="button"
                      class="plan-dot-btn ${pIdx === activeIdx ? 'active' : ''}"
                      style="${pIdx === activeIdx ? `background:${p.colorTag || '#E8927C'};` : ''}"
                      data-pick-plan-branch="${esc(br.id)}"
                      data-pick-plan-id="${esc(p.id)}"
                      aria-label="切換至 ${esc(p.code)}"
                    ></button>
                  `
                    )
                    .join('')}
                </div>
                <span class="plan-page-counter">${activeIdx + 1} / ${totalPlans}</span>
              </div>

              <button
                type="button"
                class="btn btn-xs btn-cream"
                ${nextPlan ? `data-pick-plan-branch="${esc(br.id)}" data-pick-plan-id="${esc(nextPlan.id)}"` : 'disabled style="opacity:0.45;cursor:default;"'}
              >
                下一方案 ›
              </button>
            </div>
          </div>
        `;
          })
          .join('');

  root.innerHTML = `
    <div class="fold-grid">
      <!-- LEFT: Apply Bar & Current Route Decision Summary -->
      <div class="fold-col">
        <div class="planner-apply-bar">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <div>
              <h3 class="card-title">🌿 行程預排・無限多方案樹枝圖</h3>
              <p class="card-subtitle">自由增減 Plan A / B / C / D / E…，左右滑動切換並同步至雙手機</p>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-xs btn-ai-sparkle" id="plannerAiEvalBtn">✨ AI 評估加入</button>
              <button type="button" class="btn btn-xs btn-outline" id="addBranchBtn">＋ 新增分支點</button>
            </div>
          </div>

          <div style="background:rgba(255,255,255,0.86);border-radius:14px;padding:11px 12px;font-size:12.6px;display:flex;flex-direction:column;gap:4px;">
            <div style="font-weight:800;color:var(--text-main);">📌 目前各分支選中的方案：</div>
            ${
              selectedSummaryParts.length === 0
                ? `<div style="color:var(--text-sub);">尚未設定分支決策</div>`
                : selectedSummaryParts.map((line) => `<div style="color:var(--sage-deep);font-weight:700;">• ${esc(line)}</div>`).join('')
            }
            ${
              planner.appliedLabel
                ? `<div style="margin-top:4px;padding-top:6px;border-top:1px dashed var(--border-soft);color:var(--text-sub);font-size:12px;">正式行程目前套用：<strong>${esc(planner.appliedLabel)}</strong></div>`
                : ''
            }
          </div>

          <button type="button" class="btn btn-sage btn-block" id="applyPlannerRouteBtn" ${activeBranches.length === 0 ? 'disabled' : ''}>
            ✨ 套用目前選擇的路線到正式行程
          </button>
        </div>

        <div class="card card-cream" style="padding:13px;font-size:12.5px;color:var(--text-sub);">
          <div style="font-weight:800;color:var(--text-main);margin-bottom:4px;">💡 多方案樹枝圖操作指南</div>
          <div>1. 點擊上方 <strong>Plan A / B / C…</strong> 膠囊或在卡片上<strong>左右手滑</strong>，即可在多個方案間流暢切換，樹枝連線與頁碼（如 <code>2 / 3</code>）會即時高亮更新。</div>
          <div style="margin-top:3px;">2. 按 <strong>「＋ 新增方案」</strong> 會自動編號 Plan D / E / F…，並可一鍵複製現有方案來微調。</div>
          <div style="margin-top:3px;">3. 所有方案陣列與選中狀態皆自動同步 Firebase Firestore，確認後一鍵套用覆寫正式行程！</div>
        </div>
      </div>

      <!-- RIGHT: Vertical Trunk & Branching Tree Canvas -->
      <div class="fold-col">
        <div class="tree-board">
          <div class="tree-root-card">
            <span class="badge badge-coral">🚗 旅程起點・共用主幹</span>
            <h3 style="margin:6px 0 3px;font-size:16.5px;font-weight:900;">${esc(planner.trunkTitle || 'Day 1 主幹出發')}</h3>
            <p style="margin:0;font-size:12.8px;color:var(--text-sub);">${esc(planner.trunkSubtitle || '')}</p>
          </div>
          ${branchesHtml}
        </div>
      </div>
    </div>
  `;

  // 同步還原各方案膠囊列的 scrollLeft；僅在目前選中膠囊被邊緣截斷時才平滑微調置中
  restoreHorizontalScrolls(root, hSnap, {
    activeSelector: '.plan-capsule-btn.active',
    adjustActive: true
  });

  root.querySelectorAll('[data-pick-plan-branch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setBranchPlanById(btn.dataset.pickPlanBranch, btn.dataset.pickPlanId);
    });
  });

  // Bind Multi-Slide Touch Swipe Gesture (Previous / Next Plan)
  root.querySelectorAll('[data-swipe-branch]').forEach((stage) => {
    const branchId = stage.dataset.swipeBranch;
    const track = stage.querySelector('.plan-swipe-track');
    if (!track) return;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let deltaX = 0;
    let isHorizontalSwipe = null;

    stage.addEventListener(
      'touchstart',
      (e) => {
        if (e.target.closest('[data-swipe-stop-parent="1"]')) return;
        if (!e.touches || e.touches.length !== 1) return;
        const tx = e.touches[0].clientX;
        if (tx < 24 || tx > window.innerWidth - 24) return;
        startX = tx;
        startY = e.touches[0].clientY;
        startTime = Date.now();
        deltaX = 0;
        isHorizontalSwipe = null;
        track.classList.add('dragging');
      },
      { passive: true }
    );

    stage.addEventListener(
      'touchmove',
      (e) => {
        if (!e.touches || e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        if (isHorizontalSwipe === null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
          isHorizontalSwipe = Math.abs(dx) > Math.abs(dy) * 1.15;
        }
        if (!isHorizontalSwipe) return;

        // 僅確認為水平手滑時阻止 WebView 搶走手勢，垂直捲動不受任何阻擋
        if (e.cancelable) e.preventDefault();
        deltaX = dx;

        const curIdx = Number(stage.dataset.activeIdx) || 0;
        const total = Math.max(1, Number(stage.dataset.totalPlans) || 1);
        const slidePct = 100 / total;
        const basePct = -(curIdx * slidePct);
        const stageW = stage.clientWidth || 320;
        const atEdge = (curIdx === 0 && deltaX > 0) || (curIdx === total - 1 && deltaX < 0);
        const resistance = atEdge ? 0.25 : 0.88;
        const dragPct = (deltaX / stageW) * slidePct * resistance;
        track.style.transform = `translateX(${basePct + dragPct}%)`;
      },
      { passive: false }
    );

    const endSwipe = () => {
      track.classList.remove('dragging');
      const curIdx = Number(stage.dataset.activeIdx) || 0;
      const total = Math.max(1, Number(stage.dataset.totalPlans) || 1);
      const slidePct = 100 / total;
      const br = (state.routePlanner?.branches || []).find((b) => b.id === branchId && !b.deleted);
      const elapsed = Date.now() - startTime;
      const triggered = Math.abs(deltaX) >= 36 || (Math.abs(deltaX) >= 22 && elapsed < 260);

      if (br && isHorizontalSwipe && triggered) {
        if (deltaX < 0 && curIdx < total - 1 && br.plans[curIdx + 1]) {
          setBranchPlanById(branchId, br.plans[curIdx + 1].id);
          return;
        }
        if (deltaX > 0 && curIdx > 0 && br.plans[curIdx - 1]) {
          setBranchPlanById(branchId, br.plans[curIdx - 1].id);
          return;
        }
      }
      track.style.transform = `translateX(${-(curIdx * slidePct)}%)`;
    };

    stage.addEventListener('touchend', endSwipe, { passive: true });
    stage.addEventListener('touchcancel', endSwipe, { passive: true });
  });

  // Add / Edit / Clone / Delete Individual Plans
  root.querySelectorAll('[data-add-plan-branch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const br = (state.routePlanner?.branches || []).find((b) => b.id === btn.dataset.addPlanBranch);
      if (br) openPlanEditorModal(br, null, null);
    });
  });

  root.querySelectorAll('[data-edit-plan-branch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const br = (state.routePlanner?.branches || []).find((b) => b.id === btn.dataset.editPlanBranch);
      const pl = br?.plans?.find((p) => p.id === btn.dataset.editPlanId);
      if (br && pl) openPlanEditorModal(br, pl, null);
    });
  });

  root.querySelectorAll('[data-clone-plan-branch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const br = (state.routePlanner?.branches || []).find((b) => b.id === btn.dataset.clonePlanBranch);
      const src = br?.plans?.find((p) => p.id === btn.dataset.clonePlanId);
      if (br && src) openPlanEditorModal(br, null, src);
    });
  });

  root.querySelectorAll('[data-del-plan-branch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const br = (state.routePlanner?.branches || []).find((b) => b.id === btn.dataset.delPlanBranch);
      if (!br || !Array.isArray(br.plans)) return;
      if (br.plans.length <= 1) {
        showToast('⚠️ 每個分支至少須保留 1 個方案');
        return;
      }
      const pl = br.plans.find((p) => p.id === btn.dataset.delPlanId);
      if (!pl) return;
      if (confirm(`確定要刪除「${pl.code}：${pl.title}」嗎？`)) {
        br.plans = br.plans.filter((p) => p.id !== pl.id);
        if (br.selectedPlanId === pl.id) {
          br.selectedPlanId = br.plans[0].id;
        }
        br.updatedAt = nowIso();
        state.routePlanner.updatedAt = nowIso();
        commitState(true);
        showToast(`🗑️ 已刪除 ${pl.code}`);
      }
    });
  });

  // Add / Edit / Delete Branch Decision Nodes
  root.querySelector('#plannerAiEvalBtn')?.addEventListener('click', () => {
    const firstBr = activeBranches[0] || null;
    const firstPlan = firstBr ? getSelectedPlan(firstBr) : null;
    openAiPlannerModal({
      targetMode: firstBr ? 'planner' : 'itinerary',
      defaultBranchId: firstBr?.id || '',
      defaultPlanId: firstPlan?.id || '',
      defaultDay: firstPlan?.days?.[0] || firstBr?.targetDays?.[0] || ui.selectedDay || 2
    });
  });

  root.querySelectorAll('[data-ai-eval-plan-branch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openAiPlannerModal({
        targetMode: 'planner',
        defaultBranchId: btn.dataset.aiEvalPlanBranch,
        defaultPlanId: btn.dataset.aiEvalPlanId,
        defaultDay: Number(btn.dataset.aiEvalPlanDay) || 2
      });
    });
  });

  root.querySelector('#addBranchBtn')?.addEventListener('click', () => openBranchMetaModal(null));
  root.querySelector('#emptyAddBranchBtn')?.addEventListener('click', () => openBranchMetaModal(null));

  root.querySelectorAll('[data-edit-branch-meta]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const br = (state.routePlanner?.branches || []).find((b) => b.id === btn.dataset.editBranchMeta);
      if (br) openBranchMetaModal(br);
    });
  });

  root.querySelectorAll('[data-del-branch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const br = (state.routePlanner?.branches || []).find((b) => b.id === btn.dataset.delBranch);
      if (br && confirm(`確定要刪除分支決策點「${br.decisionTitle}」嗎？`)) {
        br.deleted = true;
        br.updatedAt = nowIso();
        state.routePlanner.updatedAt = nowIso();
        commitState(true);
        showToast('已刪除分支決策點');
      }
    });
  });

  // Apply Chosen Route to Official Itinerary (with Secondary Confirmation Modal)
  root.querySelector('#applyPlannerRouteBtn')?.addEventListener('click', () => {
    const affectedDaysList = Array.from(
      new Set(
        activeBranches.flatMap((b) => {
          const chosen = getSelectedPlan(b);
          if (Array.isArray(chosen?.days) && chosen.days.length > 0) return chosen.days;
          return Array.isArray(b.targetDays) ? b.targetDays : [];
        })
      )
    ).sort((a, b) => a - b);

    openModal(
      '✨ 確認套用路線到正式行程？',
      `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="card card-cream" style="padding:12px;font-size:13px;">
          <div style="font-weight:800;margin-bottom:6px;">將串接並套用以下方案到「正式行程表」：</div>
          ${selectedSummaryParts.map((s) => `<div style="color:var(--sage-deep);font-weight:700;margin-bottom:3px;">✓ ${esc(s)}</div>`).join('')}
        </div>
        <div style="background:var(--amber-soft);border:1px solid #EBD6B2;border-radius:12px;padding:10px 12px;font-size:12.5px;color:#6B4D1E;">
          ⚠️ <strong>二次確認提醒：</strong>此動作將更新 <strong>Day ${affectedDaysList.join('、Day ')}</strong> 的正式行程內容（未涵蓋的天數如 Day 1 主幹會完整保留），並自動透過 Firebase 同步給另一支手機。
        </div>
        <div class="form-row-2">
          <button type="button" class="btn btn-cream" id="cancelApplyRouteBtn">先再想想</button>
          <button type="button" class="btn btn-sage" id="confirmApplyRouteBtn">✅ 確定套用更新</button>
        </div>
      </div>
    `,
      (body) => {
        body.querySelector('#cancelApplyRouteBtn').addEventListener('click', closeModal);
        body.querySelector('#confirmApplyRouteBtn').addEventListener('click', () => {
          const result = applyRoutePlannerToItinerary(state);
          commitState(true);
          closeModal();
          if (result.updatedDays.length > 0) {
            ui.selectedDay = result.updatedDays[0];
          }
          renderItineraryTab();
          switchTab('itinerary');
          showToast(`✨ 已套用至 Day ${result.updatedDays.join('、')}（共 ${result.addedCount} 站）！`);
        });
      }
    );
  });

  bindSwipeDeleteHandlers(root);
}

function itemsToPlannerText(items = [], fallbackDay = 2) {
  return items
    .map((it) => `D${it.day || fallbackDay} | ${it.time || '10:00'} | ${it.title || ''} | ${it.mapCode || ''}`)
    .join('\n');
}

function parsePlannerItemsText(txt, defaultDay = 2) {
  return (txt || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((s) => s.trim());
      const dMatch = (parts[0] || '').match(/\d+/);
      const day = dMatch ? Number(dMatch[0]) : defaultDay;
      const time = parts[1] || '10:00';
      const title = parts[2] || parts[0] || '未命名行程';
      const mapCode = parts[3] || '';
      return {
        day,
        time,
        title,
        category: '親子景點',
        address: '',
        mapCode,
        parking: '',
        notes: '',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
      };
    });
}

/**
 * 新增／複製微調／編輯單一方案（Plan A / B / C / D / E...）
 */
function openPlanEditorModal(branch, existingPlan = null, cloneFromPlan = null) {
  const plans = Array.isArray(branch.plans) ? branch.plans : [];
  const nextCode = getNextPlanCode(plans);
  const nextColor = PLAN_COLOR_PALETTE[plans.length % PLAN_COLOR_PALETTE.length].hex;
  const defaultDay = branch.targetDays?.[0] || (Number(branch.afterDay) + 1);

  const src = existingPlan || cloneFromPlan;
  const initCode = existingPlan ? existingPlan.code : nextCode;
  const initTitle = existingPlan
    ? existingPlan.title
    : cloneFromPlan
    ? `${cloneFromPlan.title}（微調版）`
    : '';
  const initBadge = src?.badge || '';
  const initColor = existingPlan ? existingPlan.colorTag || nextColor : nextColor;
  const initPath = src?.downstreamPath || (branch.targetDays || [defaultDay]).map((d) => `Day ${d}`).join(' → ');
  const initSummary = src?.summary || '';
  const initItemsText = itemsToPlannerText(src?.items || [], defaultDay);

  const modalTitle = existingPlan
    ? `✏️ 編輯 ${existingPlan.code}`
    : cloneFromPlan
    ? `📄 複製 ${cloneFromPlan.code} → 建立 ${nextCode}`
    : `＋ 新增方案（${nextCode}）`;

  openModal(
    modalTitle,
    `
    <form id="planEditorForm" style="display:flex;flex-direction:column;gap:11px;">
      ${
        !existingPlan && plans.length > 0
          ? `
        <div class="form-group" style="background:var(--bg-page);padding:10px;border-radius:12px;border:1px solid var(--border-soft);">
          <label class="form-label">📄 快速從現有方案複製內容來微調（選填）</label>
          <select class="form-control" id="peCloneSource">
            <option value="">— 空白建立新方案 —</option>
            ${plans
              .map(
                (p) => `<option value="${esc(p.id)}" ${cloneFromPlan?.id === p.id ? 'selected' : ''}>複製 ${esc(p.code)}：${esc(p.title)}</option>`
              )
              .join('')}
          </select>
        </div>
      `
          : ''
      }

      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">方案代號（自動帶入）</label>
          <input class="form-control" id="peCode" value="${esc(initCode)}" required />
        </div>
        <div class="form-group">
          <label class="form-label">特色短標籤</label>
          <input class="form-control" id="peBadge" value="${esc(initBadge)}" placeholder="例如：小孩最愛 / 不塞車" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">方案名稱</label>
        <input class="form-control" id="peTitle" value="${esc(initTitle)}" placeholder="例如：🌸 河口湖賞花慢活方案" required />
      </div>

      <div class="form-group">
        <label class="form-label">樹枝連線顏色標籤</label>
        <div class="color-swatch-row" id="peColorRow">
          ${PLAN_COLOR_PALETTE.map(
            (c) => `
            <label class="color-swatch-opt ${c.hex.toLowerCase() === initColor.toLowerCase() ? 'selected' : ''}" data-swatch-hex="${c.hex}">
              <input type="radio" name="peColor" value="${c.hex}" ${c.hex.toLowerCase() === initColor.toLowerCase() ? 'checked' : ''} />
              <span class="color-swatch-dot" style="background:${c.hex};"></span>
              <span>${c.name}</span>
            </label>
          `
          ).join('')}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">下游銜接路徑描述</label>
        <input class="form-control" id="pePath" value="${esc(initPath)}" placeholder="例如：Day 2 景點 A → Day 3 景點 B" />
      </div>

      <div class="form-group">
        <label class="form-label">方案簡介</label>
        <input class="form-control" id="peSum" value="${esc(initSummary)}" placeholder="簡述此方案適合的天氣或節奏" />
      </div>

      <div class="form-group">
        <label class="form-label">行程站點清單（每行一筆：<code>D天數 | 時間 | 名稱 | MapCode</code>）</label>
        <textarea class="form-control" id="peItems" style="min-height:115px;font-size:12.5px;" placeholder="D2 | 09:30 | 河口湖大石公園 | 161 360 444*25">${esc(initItemsText)}</textarea>
      </div>

      <button type="submit" class="btn btn-primary btn-block">💾 儲存方案</button>
    </form>
  `,
    (body) => {
      // Color swatch radio visual toggle
      body.querySelectorAll('.color-swatch-opt').forEach((opt) => {
        opt.addEventListener('click', () => {
          body.querySelectorAll('.color-swatch-opt').forEach((el) => el.classList.remove('selected'));
          opt.classList.add('selected');
        });
      });

      // Live clone dropdown filler
      const cloneSel = body.querySelector('#peCloneSource');
      if (cloneSel) {
        cloneSel.addEventListener('change', () => {
          const picked = plans.find((p) => p.id === cloneSel.value);
          if (!picked) return;
          body.querySelector('#peTitle').value = `${picked.title}（微調版）`;
          body.querySelector('#peBadge').value = picked.badge || '';
          body.querySelector('#pePath').value = picked.downstreamPath || '';
          body.querySelector('#peSum').value = picked.summary || '';
          body.querySelector('#peItems').value = itemsToPlannerText(picked.items || [], defaultDay);
          showToast(`📄 已載入 ${picked.code} 內容，可自由微調`);
        });
      }

      body.querySelector('#planEditorForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const chosenColor = body.querySelector('input[name="peColor"]:checked')?.value || initColor;
        const parsedItems = parsePlannerItemsText(body.querySelector('#peItems').value, defaultDay);
        const daysFromItems = Array.from(new Set(parsedItems.map((it) => it.day))).sort((a, b) => a - b);

        const payload = {
          code: body.querySelector('#peCode').value.trim() || initCode,
          title: body.querySelector('#peTitle').value.trim(),
          badge: body.querySelector('#peBadge').value.trim(),
          colorTag: chosenColor,
          days: daysFromItems.length > 0 ? daysFromItems : [...(branch.targetDays || [defaultDay])],
          downstreamPath: body.querySelector('#pePath').value.trim(),
          summary: body.querySelector('#peSum').value.trim(),
          items: parsedItems,
          updatedAt: nowIso()
        };

        if (existingPlan) {
          Object.assign(existingPlan, payload);
        } else {
          const newPlan = { id: generateId('plan'), ...payload };
          branch.plans.push(newPlan);
          branch.selectedPlanId = newPlan.id;
        }
        branch.updatedAt = nowIso();
        state.routePlanner.updatedAt = nowIso();
        commitState(true);
        closeModal();
        showToast(existingPlan ? `✅ 已更新 ${payload.code}` : `✨ 已新增 ${payload.code} 並切換至該方案！`);
      });
    }
  );
}

/**
 * 新增／編輯分支決策點（決定在哪一天分岔與涵蓋天數）
 */
function openBranchMetaModal(existing) {
  const br = existing || {
    afterDay: 2,
    targetDays: [3],
    decisionTitle: 'Day 2 結束後・新路線分岔點',
    decisionSubtitle: '可自由新增 Plan A / B / C / D… 多套備案'
  };

  openModal(
    existing ? '⚙️ 編輯分岔決策點設定' : '🌿 新增分岔決策點',
    `
    <form id="branchMetaForm" style="display:flex;flex-direction:column;gap:11px;">
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">在哪一天之後分岔（Day X）</label>
          <input type="number" min="1" max="29" class="form-control" id="bmAfter" value="${Number(br.afterDay) || 1}" required />
        </div>
        <div class="form-group">
          <label class="form-label">涵蓋天數（逗號分隔，如 3,4）</label>
          <input class="form-control" id="bmDays" value="${esc((br.targetDays || [3]).join(','))}" required />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">決策點標題</label>
        <input class="form-control" id="bmTitle" value="${esc(br.decisionTitle)}" required />
      </div>
      <div class="form-group">
        <label class="form-label">決策提示說明</label>
        <input class="form-control" id="bmSub" value="${esc(br.decisionSubtitle || '')}" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">💾 ${existing ? '儲存決策點設定' : '建立分支並預設 Plan A / B'}</button>
    </form>
  `,
    (body) => {
      body.querySelector('#branchMetaForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const afterDay = Number(body.querySelector('#bmAfter').value) || 1;
        const targetDays = body
          .querySelector('#bmDays')
          .value.split(/[,，\s]+/)
          .map((n) => Number(n))
          .filter((n) => n >= 1 && n <= 30);
        const daysClean = targetDays.length > 0 ? targetDays : [afterDay + 1];
        const ts = nowIso();

        if (existing) {
          existing.afterDay = afterDay;
          existing.targetDays = daysClean;
          existing.decisionTitle = body.querySelector('#bmTitle').value.trim();
          existing.decisionSubtitle = body.querySelector('#bmSub').value.trim();
          existing.updatedAt = ts;
        } else {
          const planAId = generateId('plan');
          const planBId = generateId('plan');
          const pathTxt = daysClean.map((d) => `Day ${d}`).join(' → ');
          state.routePlanner.branches.push({
            id: generateId('branch'),
            afterDay,
            targetDays: daysClean,
            decisionTitle: body.querySelector('#bmTitle').value.trim(),
            decisionSubtitle: body.querySelector('#bmSub').value.trim(),
            selectedPlanId: planAId,
            plans: [
              {
                id: planAId,
                code: 'Plan A',
                title: '☀️ 晴天主路線',
                badge: '首選方案',
                colorTag: PLAN_COLOR_PALETTE[0].hex,
                days: [...daysClean],
                downstreamPath: pathTxt,
                summary: '點擊右上「✏️ 編輯」填入景點站點，或點「＋ 新增方案」擴充 Plan C / D！',
                items: [],
                updatedAt: ts
              },
              {
                id: planBId,
                code: 'Plan B',
                title: '🌧️ 雨天／彈性備案',
                badge: '備案',
                colorTag: PLAN_COLOR_PALETTE[1].hex,
                days: [...daysClean],
                downstreamPath: pathTxt,
                summary: '可自由編輯或點「＋ 新增方案」繼續建立 Plan C、Plan D…',
                items: [],
                updatedAt: ts
              }
            ],
            updatedAt: ts,
            deleted: false
          });
        }
        state.routePlanner.updatedAt = ts;
        commitState(true);
        closeModal();
        showToast(existing ? '✅ 已更新決策點設定' : '🌿 已新增分支決策點！');
      });
    }
  );
}

/* ==========================================================================
   TAB 2: 互動地圖與「SOS 急找育嬰室／熱水／廁所」
   ========================================================================== */
function getFilteredMapPins() {
  const active = (state.mapPins || []).filter((p) => !p.deleted);
  if (ui.sosMode) {
    return active.filter((p) => {
      const s = p.sos || {};
      return s.hasNursingRoom || s.hasHotWater70 || s.hasDiaperTable || s.hasCleanToilet;
    });
  }
  if (ui.mapCategory === 'all') return active;
  return active.filter((p) => p.category === ui.mapCategory);
}

function ensureLeafletMap() {
  if (ui.leafletMap) return;
  if (typeof window.L === 'undefined') {
    const mapEl = document.getElementById('leafletMap');
    if (mapEl) {
      mapEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-sub);">📡 離線或地圖圖資載入中… 您仍可在左側清單查看所有據點的 MapCode、樓層備註與育嬰室資訊！</div>`;
    }
    return;
  }

  const map = window.L.map('leafletMap', {
    center: [35.42, 138.82],
    zoom: 11,
    zoomControl: false
  });
  window.L.control.zoom({ position: 'bottomright' }).addTo(map);

  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);

  map.on('click', (e) => {
    if (!ui.pinDropMode) return;
    const { lat, lng } = e.latlng;
    ui.pinDropMode = false;
    renderMapFloatingBar();
    openMapPinModal(null, { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) });
  });

  ui.leafletMap = map;

  // 監聽視窗縮放與容器尺寸變化（Fold 8 展開／收合自動重算地圖尺寸）
  const mapEl = document.getElementById('leafletMap');
  if (mapEl && typeof ResizeObserver !== 'undefined' && !ui.mapResizeObserver) {
    ui.mapResizeObserver = new ResizeObserver(() => {
      scheduleMapInvalidate(false, 120);
    });
    ui.mapResizeObserver.observe(mapEl);
  }
}

function syncMapMarkers(fitBounds = false) {
  if (!ui.leafletMap || typeof window.L === 'undefined') return;

  // Clear old markers
  ui.leafletMarkers.forEach((m) => ui.leafletMap.removeLayer(m));
  ui.leafletMarkers.clear();

  const pins = getFilteredMapPins();
  const bounds = [];

  pins.forEach((pin) => {
    if (typeof pin.lat !== 'number' || typeof pin.lng !== 'number') return;
    const catMeta = MAP_CATEGORIES.find((c) => c.key === pin.category) || MAP_CATEGORIES[0];
    const iconHtml = `
      <div class="custom-map-marker ${ui.sosMode ? 'sos-marker' : ''}" style="background:${ui.sosMode ? '#D96B6B' : catMeta.color};">
        <span>${ui.sosMode ? '🍼' : catMeta.icon}</span>
      </div>
    `;

    const divIcon = window.L.divIcon({
      html: iconHtml,
      className: '',
      iconSize: [34, 34],
      iconAnchor: [17, 34],
      popupAnchor: [0, -32]
    });

    const marker = window.L.marker([pin.lat, pin.lng], { icon: divIcon }).addTo(ui.leafletMap);
    const s = pin.sos || {};
    const popupHtml = `
      <div style="font-family:var(--font-round);min-width:190px;color:#4A3F35;">
        <div style="font-weight:800;font-size:14px;margin-bottom:4px;">${esc(pin.name)}</div>
        ${pin.mapCode ? `<div style="font-size:12px;margin-bottom:4px;"><strong>MapCode：</strong>${esc(pin.mapCode)}</div>` : ''}
        ${s.floorNote ? `<div style="font-size:12px;color:#C45656;margin-bottom:4px;">📍 ${esc(s.floorNote)}</div>` : ''}
        <a href="${esc(getGoogleMapsUrl(pin))}" target="_blank" rel="noopener" style="display:inline-block;margin-top:4px;background:#7FA68A;color:#fff;padding:4px 10px;border-radius:8px;font-size:12px;font-weight:700;">🧭 開啟 Google 導航</a>
      </div>
    `;
    marker.bindPopup(popupHtml);
    marker.on('click', () => {
      ui.selectedPinId = pin.id;
      renderMapSidebar();
    });

    ui.leafletMarkers.set(pin.id, marker);
    bounds.push([pin.lat, pin.lng]);
  });

  if (fitBounds && bounds.length > 0) {
    ui.leafletMap.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
  }
}

function renderMapFloatingBar() {
  const bar = document.getElementById('mapFloatingBar');
  if (!bar) return;
  bar.innerHTML = `
    <button type="button" class="btn btn-sm ${ui.pinDropMode ? 'btn-primary' : 'btn-outline'}" id="togglePinDropBtn" style="box-shadow:var(--shadow-card);">
      ${ui.pinDropMode ? '📍 請點擊地圖任一處釘選！（取消）' : '📌 點擊地圖釘選「我想去的點」'}
    </button>
    <button type="button" class="btn btn-sm ${ui.sosMode ? 'btn-alert' : 'btn-outline'}" id="toggleMapSosBtn" style="box-shadow:var(--shadow-card);">
      ${ui.sosMode ? '🆘 SOS 救急模式（開啟中）' : '🆘 只看育嬰室／熱水／廁所'}
    </button>
    <button type="button" class="btn btn-sm btn-cream" id="fitMapBoundsBtn" style="box-shadow:var(--shadow-card);">🎯 聚焦全部</button>
  `;

  bar.querySelector('#togglePinDropBtn')?.addEventListener('click', () => {
    ui.pinDropMode = !ui.pinDropMode;
    renderMapFloatingBar();
    if (ui.pinDropMode) showToast('📌 釘選模式已開啟！直接點一下地圖即可新增「我想去的點」');
  });

  bar.querySelector('#toggleMapSosBtn')?.addEventListener('click', () => {
    ui.sosMode = !ui.sosMode;
    renderMapFloatingBar();
    renderMapSidebar();
    syncMapMarkers(true);
  });

  bar.querySelector('#fitMapBoundsBtn')?.addEventListener('click', () => syncMapMarkers(true));
}

function renderMapSidebar() {
  const root = document.getElementById('mapSidebarRoot');
  if (!root) return;

  const pins = getFilteredMapPins();
  const allActivePins = (state.mapPins || []).filter((p) => !p.deleted);
  const selectedPin = pins.find((p) => p.id === ui.selectedPinId) || null;

  // Compute nearby recommendations for selected pin
  let nearbyHtml = '';
  if (selectedPin && typeof selectedPin.lat === 'number') {
    const nearby = allActivePins
      .filter((p) => p.id !== selectedPin.id && typeof p.lat === 'number')
      .map((p) => ({ ...p, distKm: haversineKm(selectedPin.lat, selectedPin.lng, p.lat, p.lng) }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 3);

    if (nearby.length > 0) {
      nearbyHtml = `
        <div class="card card-sage" style="padding:13px;">
          <div style="font-size:13.5px;font-weight:800;color:var(--sage-deep);margin-bottom:8px;">
            ✨ 「${esc(selectedPin.name)}」周邊推薦景點／補給點
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;">
            ${nearby
              .map(
                (n) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;padding:8px 10px;border-radius:12px;">
                <div style="min-width:0;">
                  <div style="font-size:13px;font-weight:800;">${esc(n.name)}</div>
                  <div style="font-size:11.5px;color:var(--text-sub);">距離約 ${n.distKm.toFixed(1)} km ${n.sos?.hasHotWater70 ? '・🍼 有70°C熱水' : ''}</div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                  <button type="button" class="btn btn-xs btn-cream" data-focus-pin="${esc(n.id)}">查看</button>
                  <a class="btn btn-xs btn-sage" href="${esc(getGoogleMapsUrl(n))}" target="_blank" rel="noopener">導航</a>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    }
  }

  root.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      ${
        ui.sosMode
          ? `
        <div class="card card-alert" style="padding:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="font-weight:900;color:var(--alert-deep);font-size:15px;">🆘 育嬰室 / 70°C 熱水 / 廁所救急模式</div>
            <button type="button" class="btn btn-xs btn-outline" id="exitSosModeBtn">返回一般地圖</button>
          </div>
          <p style="margin:6px 0 0;font-size:12.5px;color:#7D3333;">已高亮標記 ${pins.length} 個親子急救據點，直接顯示精確樓層、70°C 調乳熱水與「爸爸可否進入」實測備註。</p>
        </div>
      `
          : `
        <div class="card" style="padding:14px;">
          <div class="section-bar" style="margin-bottom:8px;">
            <h3 class="card-title">🗺️ 富士山親子地標篩選</h3>
            <button type="button" class="btn btn-xs btn-primary" id="manualAddPinBtn">＋ 手動新增地標</button>
          </div>
          <div class="scroll-pills">
            ${MAP_CATEGORIES.map(
              (c) => `
              <button type="button" class="filter-pill ${ui.mapCategory === c.key ? 'active' : ''}" data-map-cat="${c.key}">
                ${c.icon} ${c.label}
              </button>
            `
            ).join('')}
          </div>
        </div>
      `
      }

      ${nearbyHtml}

      <div class="map-pin-list">
        ${
          pins.length === 0
            ? `<div class="card card-cream" style="text-align:center;padding:22px;">此分類目前沒有地標，試著切換分類或點擊地圖釘選新地點！</div>`
            : pins
                .map((pin) => {
                  const cat = MAP_CATEGORIES.find((c) => c.key === pin.category) || MAP_CATEGORIES[0];
                  const s = pin.sos || {};
                  const isSel = ui.selectedPinId === pin.id;
                  return `
                <div class="map-pin-card ${isSel ? 'selected' : ''} ${ui.sosMode ? 'sos-highlight' : ''}" data-select-pin="${esc(pin.id)}">
                  <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                    <div>
                      <span class="badge badge-cream" style="margin-bottom:4px;">${cat.icon} ${cat.label}</span>
                      <div style="font-size:15px;font-weight:800;">${esc(pin.name)}</div>
                    </div>
                    <a class="btn btn-xs btn-sage" href="${esc(getGoogleMapsUrl(pin))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">🧭 導航</a>
                  </div>

                  ${pin.notes ? `<p style="margin:6px 0;font-size:12.5px;color:var(--text-sub);">${esc(pin.notes)}</p>` : ''}

                  <div class="pill-row" style="margin-top:6px;">
                    ${s.hasNursingRoom ? `<span class="badge badge-coral">🤱 育嬰室</span>` : ''}
                    ${s.hasHotWater70 ? `<span class="badge badge-alert">🍼 70°C 調乳熱水</span>` : ''}
                    ${s.hasDiaperTable ? `<span class="badge badge-sage">👶 尿布台（${s.dadCanEnter ? '爸爸可入' : '僅限媽媽'}）</span>` : ''}
                    ${s.hasCleanToilet ? `<span class="badge badge-cream">🚻 乾淨廁所</span>` : ''}
                  </div>

                  ${
                    s.floorNote || s.testedNote
                      ? `
                    <div class="sos-floor-box">
                      ${s.floorNote ? `<div><strong>📍 精確樓層：</strong>${esc(s.floorNote)}</div>` : ''}
                      ${s.testedNote ? `<div style="margin-top:2px;"><strong>📝 實測備註：</strong>${esc(s.testedNote)}</div>` : ''}
                    </div>
                  `
                      : ''
                  }

                  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:9px;">
                    <div class="mapcode-box" style="padding:3px 8px;" onclick="event.stopPropagation()">
                      <span class="mapcode-label">MC</span>
                      <span class="mapcode-val" style="font-size:14px;">${esc(pin.mapCode || '未設')}</span>
                      ${pin.mapCode ? `<button type="button" class="btn btn-xs btn-primary" data-copy="${esc(pin.mapCode)}" data-copy-label="MapCode">複製</button>` : ''}
                      <button type="button" class="btn btn-xs btn-ghost" data-quick-mapcode="mapPins" data-item-id="${esc(pin.id)}">✏️</button>
                    </div>
                    <button type="button" class="btn btn-xs btn-cream" data-edit-pin="${esc(pin.id)}" onclick="event.stopPropagation()">編輯</button>
                    <button type="button" class="btn btn-xs btn-ghost" data-del-pin="${esc(pin.id)}" onclick="event.stopPropagation()">刪除</button>
                  </div>
                </div>
              `;
                })
                .join('')
        }
      </div>
    </div>
  `;

  root.querySelector('#exitSosModeBtn')?.addEventListener('click', () => {
    ui.sosMode = false;
    renderMapFloatingBar();
    renderMapSidebar();
    syncMapMarkers(true);
  });

  root.querySelector('#manualAddPinBtn')?.addEventListener('click', () => openMapPinModal(null));

  root.querySelectorAll('[data-map-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.mapCategory = btn.dataset.mapCat;
      renderMapSidebar();
      syncMapMarkers(true);
    });
  });

  const focusPinById = (pinId) => {
    const pin = (state.mapPins || []).find((p) => p.id === pinId);
    if (!pin) return;
    ui.selectedPinId = pin.id;
    renderMapSidebar();
    if (ui.leafletMap && typeof pin.lat === 'number') {
      ui.leafletMap.flyTo([pin.lat, pin.lng], 14, { duration: 0.6 });
      const marker = ui.leafletMarkers.get(pin.id);
      if (marker) marker.openPopup();
    }
  };

  root.querySelectorAll('[data-select-pin]').forEach((card) => {
    card.addEventListener('click', () => focusPinById(card.dataset.selectPin));
  });

  root.querySelectorAll('[data-focus-pin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.sosMode = false;
      ui.mapCategory = 'all';
      renderMapFloatingBar();
      syncMapMarkers(false);
      focusPinById(btn.dataset.focusPin);
    });
  });

  root.querySelectorAll('[data-edit-pin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pin = state.mapPins.find((p) => p.id === btn.dataset.editPin);
      if (pin) openMapPinModal(pin);
    });
  });

  root.querySelectorAll('[data-del-pin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pin = state.mapPins.find((p) => p.id === btn.dataset.delPin);
      if (pin && confirm(`確定要刪除地標「${pin.name}」嗎？`)) {
        pin.deleted = true;
        pin.updatedAt = nowIso();
        commitState(true);
        syncMapMarkers(false);
        showToast('已刪除地標');
      }
    });
  });

  bindCommonCopyAndMapcode(root);
}

/* ==========================================================================
   TAB 3: 航班選擇、機場接送與住宿管家
   ========================================================================== */
function buildFlightSearchUrls(fs) {
  const from = (fs.from || 'TSA').toUpperCase();
  const to = (fs.to || 'HND').toUpperCase();
  const dep = fs.departDate || state.tripInfo.startDate || '';
  const ret = fs.returnDate || state.tripInfo.endDate || '';
  const adults = Number(fs.adults) || 2;
  const children = Number(fs.children) || 0;

  // Google Flights reliable natural query URL
  const gQuery = encodeURIComponent(
    `Flights to ${to} from ${from} on ${dep} through ${ret} ${adults} adults${children > 0 ? ` ${children} child` : ''}`
  );
  const googleFlightsUrl = `https://www.google.com/travel/flights?hl=zh-TW&curr=TWD&q=${gQuery}`;

  // Skyscanner Taiwan deep-link (YYMMDD format)
  const fmtSky = (dStr) => (dStr && dStr.length === 10 ? dStr.slice(2, 4) + dStr.slice(5, 7) + dStr.slice(8, 10) : '');
  const depSky = fmtSky(dep);
  const retSky = fmtSky(ret);
  const childAges = children > 0 ? `&childrenv2=${Array(children).fill('2').join('%7c')}` : '';
  const skyscannerUrl = depSky && retSky
    ? `https://www.skyscanner.com.tw/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/${depSky}/${retSky}/?adults=${adults}${childAges}&adultsv2=${adults}&cabinclass=economy&rtn=1`
    : `https://www.skyscanner.com.tw/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/`;

  return { googleFlightsUrl, skyscannerUrl };
}

function renderFlightHotelTab() {
  const root = document.getElementById('flightHotelRoot');
  if (!root) return;

  const info = state.tripInfo;
  const fs = info.flightSearch;
  const fl = info.flights;
  const tr = info.airportTransfer;
  const hotels = (state.accommodation || []).filter((h) => !h.deleted);

  const renderTransferCard = (legKey, title, data) => {
    const d = daysUntil(data.deadlineDate);
    let dlBadge = data.booked ? '✅ 已預約完成' : '⚠️ 尚未預約';
    let dlClass = data.booked ? 'badge-sage' : 'badge-alert';
    if (!data.booked && d !== null) {
      dlBadge = d < 0 ? `🚨 已逾期 ${Math.abs(d)} 天` : d === 0 ? '🚨 今天截止預約！' : `⏰ 倒數 ${d} 天截止`;
    }
    const flightDate = fl?.[legKey]?.date || '';
    const transferCalBarHtml = renderCalendarSyncBar({
      entityType: 'transfer',
      entityId: legKey,
      entity: data,
      slots: buildTransferCalendarSlots(legKey, data, flightDate)
    });

    return `
      <div class="transfer-card ${data.booked ? 'booked' : 'unbooked'}">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <div>
            <div style="font-weight:800;font-size:15px;">${title}</div>
            <span class="badge ${dlClass}" style="margin-top:3px;">${dlBadge}</span>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" data-toggle-transfer="${legKey}" ${data.booked ? 'checked' : ''} />
            <span>${data.booked ? '已預約' : '待預約'}</span>
          </label>
        </div>

        <div class="info-grid-2" style="margin-top:8px;">
          <div class="info-kv">
            <div class="info-kv-label">預約管道</div>
            <div class="info-kv-value">${esc(data.channel || '未填寫')}</div>
          </div>
          <div class="info-kv">
            <div class="info-kv-label">預約截止日</div>
            <div class="info-kv-value">${esc(data.deadlineDate || '未設定')}</div>
          </div>
          <div class="info-kv">
            <div class="info-kv-label">上車時間＆地點</div>
            <div class="info-kv-value">${esc(data.pickupTime || '—')}・${esc(data.pickupLocation || '未填')}</div>
          </div>
          <div class="info-kv">
            <div class="info-kv-label">汽座／增高墊確認</div>
            <div class="info-kv-value">${data.carSeatConfirmed ? '✅ 已備註' : '⚠️ 待確認'} ${esc(data.carSeatNote || '')}</div>
          </div>
        </div>
        <div style="font-size:12.5px;color:var(--text-sub);margin-top:8px;">
          🧳 行李與推車：${esc(data.luggageCount || '未填寫')}
        </div>
        ${
          data.driverName || data.driverPhone || data.plateNo
            ? `<div style="font-size:12.5px;font-weight:700;margin-top:5px;">🚘 司機：${esc(data.driverName)}｜${esc(data.driverPhone)}｜車牌 ${esc(data.plateNo)}</div>`
            : `<div style="font-size:12px;color:var(--text-muted);margin-top:5px;">尚未填寫司機姓名、電話與車牌（預約後可按編輯補上）</div>`
        }
        <div style="margin-top:10px;">
          <button type="button" class="btn btn-xs btn-outline" data-edit-transfer="${legKey}">✏️ 編輯${legKey === 'outbound' ? '去程' : '回程'}接送資料</button>
        </div>
        ${transferCalBarHtml}
      </div>
    `;
  };

  root.innerHTML = `
    <div class="fold-grid fold-grid-equal">
      <!-- LEFT COLUMN: Airport Comparator, Quick Flight Search, Booked Flights, Airport Transfer -->
      <div class="fold-col">
        <!-- 1. Airport Route Comparator -->
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">🛫 台灣出發 ↔ 日本機場比較器</h3>
              <p class="card-subtitle">比較通關速度、開往富士山車程與親子推薦度</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${AIRPORT_ROUTES.map((r) => {
              const chosen = info.selectedAirportRouteId === r.id;
              return `
                <div class="route-card ${chosen ? 'chosen' : ''}">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                    <div>
                      <span style="font-size:15.5px;font-weight:900;">${esc(r.label)}</span>
                      <span class="badge ${chosen ? 'badge-sage' : 'badge-coral'}" style="margin-left:6px;">${esc(r.badge)}</span>
                    </div>
                    <button type="button" class="btn btn-xs ${chosen ? 'btn-sage' : 'btn-outline'}" data-choose-route="${r.id}">
                      ${chosen ? '✓ 目前選定方案' : '設為選定方案'}
                    </button>
                  </div>
                  <div style="font-size:12.5px;margin-top:6px;display:grid;gap:3px;">
                    <div><strong>親子推薦：</strong>${'★'.repeat(r.familyScore)}${'☆'.repeat(5 - r.familyScore)}｜<strong>通關：</strong>${esc(r.customsSpeed)}</div>
                    <div><strong>🚗 至河口湖：</strong>${esc(r.driveToKawaguchiko)}</div>
                    <div><strong>🚗 至御殿場：</strong>${esc(r.driveToGotemba)}</div>
                    <div style="color:var(--text-sub);"><strong>航班：</strong>${esc(r.flightsSummary)}</div>
                    <div style="color:var(--sage-deep);">👍 ${esc(r.pros)}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- 2. Quick Flight Searcher -->
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">🔍 快速航班即時查價器</h3>
              <p class="card-subtitle">免付費 API，一鍵組合日期人數直達即時班次頁</p>
            </div>
          </div>
          <div class="form-row-2" style="margin-bottom:10px;">
            <div class="form-group">
              <label class="form-label">台灣出發機場</label>
              <select class="form-control" id="fsFrom">
                <option value="TSA" ${fs.from === 'TSA' ? 'selected' : ''}>TSA 台北松山</option>
                <option value="TPE" ${fs.from === 'TPE' ? 'selected' : ''}>TPE 台灣桃園</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">日本抵達機場</label>
              <select class="form-control" id="fsTo">
                <option value="HND" ${fs.to === 'HND' ? 'selected' : ''}>HND 東京羽田</option>
                <option value="NRT" ${fs.to === 'NRT' ? 'selected' : ''}>NRT 東京成田</option>
                <option value="FSZ" ${fs.to === 'FSZ' ? 'selected' : ''}>FSZ 富士山靜岡</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">去程日期</label>
              <input type="date" class="form-control" id="fsDep" value="${esc(fs.departDate || info.startDate)}" />
            </div>
            <div class="form-group">
              <label class="form-label">回程日期</label>
              <input type="date" class="form-control" id="fsRet" value="${esc(fs.returnDate || info.endDate)}" />
            </div>
            <div class="form-group">
              <label class="form-label">大人人數</label>
              <input type="number" min="1" max="9" class="form-control" id="fsAdults" value="${Number(fs.adults) || 2}" />
            </div>
            <div class="form-group">
              <label class="form-label">兒童／嬰幼兒人數</label>
              <input type="number" min="0" max="6" class="form-control" id="fsChildren" value="${Number(fs.children) || 0}" />
            </div>
          </div>
          <div class="form-row-2">
            <button type="button" class="btn btn-primary" id="openGoogleFlightsBtn">✈️ 開啟 Google Flights</button>
            <button type="button" class="btn btn-sage" id="openSkyscannerBtn">🔎 開啟 Skyscanner</button>
          </div>
        </div>

        <!-- 3. Booked Flights Card -->
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">🎫 已訂航班資訊卡</h3>
              <p class="card-subtitle">大字體起降時間、航廈報到＆推車機邊託運備忘</p>
            </div>
            <button type="button" class="btn btn-xs btn-cream" id="editFlightsBtn">✏️ 編輯航班</button>
          </div>

          <div style="display:flex;flex-direction:column;gap:12px;">
            ${[
              { label: '去程 Outbound', data: fl.outbound },
              { label: '回程 Return', data: fl.return }
            ]
              .map(
                (leg) => `
              <div class="flight-leg-card">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span class="badge badge-coral">${leg.label}・${esc(leg.data.date || '日期待定')}</span>
                  <span style="font-size:14px;font-weight:900;">${esc(leg.data.flightNo || '未填班號')} <small style="color:var(--text-sub);">${esc(leg.data.airline || '')}</small></span>
                </div>
                <div class="flight-route-visual">
                  <div>
                    <div class="flight-time-big">${esc(leg.data.departTime || '--:--')}</div>
                    <div style="font-size:12.5px;font-weight:700;color:var(--text-sub);">${esc(leg.data.departAirport || '')}</div>
                  </div>
                  <div class="flight-arrow">━━ ✈️ ━━</div>
                  <div style="text-align:right;">
                    <div class="flight-time-big">${esc(leg.data.arriveTime || '--:--')}</div>
                    <div style="font-size:12.5px;font-weight:700;color:var(--text-sub);">${esc(leg.data.arriveAirport || '')}</div>
                  </div>
                </div>
                <div style="font-size:12.5px;display:grid;gap:4px;border-top:1px dashed var(--border-soft);padding-top:8px;">
                  <div><strong>航廈：</strong>${esc(leg.data.terminal || '—')}</div>
                  <div><strong>報到／育嬰室：</strong>${esc(leg.data.checkinNote || '—')}</div>
                  <div><strong>行李額度：</strong>${esc(leg.data.baggageAllowance || '—')}</div>
                  <div><strong>🛞 推車託運：</strong>${esc(leg.data.strollerNote || '—')}</div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <!-- 4. Airport Transfer Manager -->
        <div class="card" id="airportTransferSection">
          <div class="card-header">
            <div>
              <h3 class="card-title">🚗 台灣機場接送預約管家</h3>
              <p class="card-subtitle">未預約會自動顯示於「主頁」頂部提醒橫幅，並可自動同步至 Google 日曆</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${renderTransferCard('outbound', '去程接送（台灣住家 → 機場）', tr.outbound)}
            ${renderTransferCard('return', '回程接送（機場 → 台灣住家）', tr.return)}
          </div>
        </div>

        <!-- 5. Japan Local Charter Manager (Yokohama -> Narita Day 8) -->
        ${(() => {
          const jc = info.japanCharter || {};
          const jDays = daysUntil(jc.deadlineDate);
          let jBadge = jc.booked ? '✅ 已完成預訂' : '⚠️ 建議出發前 1–2 個月預訂';
          let jClass = jc.booked ? 'badge-sage' : 'badge-alert';
          if (!jc.booked && jDays !== null) {
            jBadge = jDays < 0 ? '已過建議預訂日' : jDays === 0 ? '今天建議預訂' : `建議預訂倒數 ${jDays} 天`;
          }
          return `
            <div class="card" id="japanCharterSection">
              <div class="card-header">
                <div>
                  <h3 class="card-title">🚐 日本當地送機包車管家（橫濱 → 成田）</h3>
                  <p class="card-subtitle">橫濱 3 晚不開車・Day 8 退房專車直達成田機場（Hiace＋雙汽座）</p>
                </div>
                <label class="toggle-switch">
                  <input type="checkbox" id="toggleJapanCharterChk" ${jc.booked ? 'checked' : ''} />
                  <span>${jc.booked ? '已預訂' : '待預訂'}</span>
                </label>
              </div>
              <div style="margin-bottom:10px;">
                <span class="badge ${jClass}">${jBadge}</span>
                ${jc.date ? `<span class="badge badge-cream" style="margin-left:6px;">${esc(jc.date)} ${esc(jc.pickupTime || '09:30')} 出發</span>` : ''}
              </div>
              <div class="info-grid-2">
                <div class="info-kv">
                  <div class="info-kv-label">上車地點</div>
                  <div class="info-kv-value" style="font-size:12.5px;">${esc(jc.pickupLocation || 'OMO5 横浜馬車道')}</div>
                </div>
                <div class="info-kv">
                  <div class="info-kv-label">目的地＆車程</div>
                  <div class="info-kv-value" style="font-size:12.5px;">${esc(jc.dropoffLocation || '成田機場 NRT')}<br>${esc(jc.duration || '約 90–120 分')}</div>
                </div>
                <div class="info-kv">
                  <div class="info-kv-label">預算行情</div>
                  <div class="info-kv-value" style="font-size:12.5px;">${esc(jc.estimatedCost || '約 ¥23,000–32,000 起')}</div>
                </div>
                <div class="info-kv">
                  <div class="info-kv-label">車型與汽座需求</div>
                  <div class="info-kv-value" style="font-size:12.5px;">${esc(jc.vehicleNote || 'Hiace＋2 張兒童座椅')}</div>
                </div>
              </div>
              ${
                jc.driverName || jc.driverPhone || jc.plateNo
                  ? `<div style="font-size:12.5px;font-weight:700;margin-top:8px;">🚘 司機：${esc(jc.driverName)}｜${esc(jc.driverPhone)}｜車牌 ${esc(jc.plateNo)}</div>`
                  : `<div style="font-size:12px;color:var(--text-muted);margin-top:8px;">尚未填入司機與車牌資訊（預訂後可點編輯補填）</div>`
              }
              <div style="margin-top:10px;">
                <button type="button" class="btn btn-xs btn-outline" id="editJapanCharterBtn">✏️ 編輯橫濱→成田包車資訊</button>
              </div>
            </div>
          `;
        })()}
      </div>

      <!-- RIGHT COLUMN: Accommodations Manager -->
      <div class="fold-col">
        <div class="card" style="padding:14px;">
          <div class="section-bar">
            <div>
              <h3 class="card-title">🏨 住宿管家（連動智慧行李清單）</h3>
              <p class="card-subtitle">勾選飯店泳池、洗烘衣機或消毒鍋狀態，將即時觸發「準備」頁推薦！</p>
            </div>
            <button type="button" class="btn btn-sm btn-primary" id="addHotelBtn">＋ 新增住宿</button>
          </div>
        </div>

        ${
          hotels.length === 0
            ? `<div class="card card-cream" style="text-align:center;padding:28px;">尚未新增住宿飯店，點擊上方「＋ 新增住宿」建立您的富士山親子飯店！</div>`
            : hotels
                .map((h) => {
                  const cancelDays = daysUntil(h.freeCancelDate);
                  let cancelBadge = '';
                  if (h.freeCancelDate) {
                    if (cancelDays !== null && cancelDays >= 0) {
                      cancelBadge = `<span class="badge ${cancelDays <= 7 ? 'badge-alert' : 'badge-amber'}">免費取消截止：${esc(h.freeCancelDate)}（剩 ${cancelDays} 天）</span>`;
                    } else {
                      cancelBadge = `<span class="badge badge-cream">免費取消日：${esc(h.freeCancelDate)}</span>`;
                    }
                  }

                  const hotelCalBarHtml = renderCalendarSyncBar({
                    entityType: 'hotel',
                    entityId: h.id,
                    entity: h,
                    slots: buildHotelCalendarSlots(h)
                  });

                  const hotelInnerHtml = `
              <article class="card" id="hotelCard_${esc(h.id)}">
                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                  <div>
                    <span class="badge badge-coral">${esc(h.nights || '住宿')}</span>
                    <h4 style="margin:6px 0 2px;font-size:17px;font-weight:900;">${esc(h.name)}</h4>
                    ${h.jpName ? `<div style="font-size:12.5px;color:var(--text-sub);">${esc(h.jpName)}</div>` : ''}
                    ${h.stayHint ? `<div style="font-size:12px;color:var(--sage-deep);margin-top:4px;font-weight:600;">💡 ${esc(h.stayHint)}</div>` : ''}
                  </div>
                  <div style="display:flex;gap:6px;align-items:center;">
                    <span class="swipe-del-hint-tag">← 左滑刪除</span>
                    <button type="button" class="btn btn-xs btn-cream" data-edit-hotel="${esc(h.id)}">編輯</button>
                  </div>
                </div>

                ${cancelBadge ? `<div style="margin-top:8px;">${cancelBadge}</div>` : ''}
                ${hotelCalBarHtml}

                <!-- Big Driver Card Trigger -->
                <div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;">
                  <button type="button" class="btn btn-primary" data-driver-card="${esc(h.id)}">🚕 給導航／司機看大字卡</button>
                  <a class="btn btn-sage" href="${esc(getGoogleMapsUrl({ address: h.address, name: h.jpName || h.name }))}" target="_blank" rel="noopener">🧭 導航至飯店</a>
                </div>

                <!-- Copyable Details -->
                <div class="info-grid-2">
                  <div class="info-kv">
                    <div class="info-kv-label">訂房編號</div>
                    <div class="info-kv-value" style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                      <span>${esc(h.bookingRef || '—')}</span>
                      ${h.bookingRef ? `<button type="button" class="btn btn-xs btn-outline" data-copy="${esc(h.bookingRef)}" data-copy-label="訂房編號">複製</button>` : ''}
                    </div>
                  </div>
                  <div class="info-kv">
                    <div class="info-kv-label">入住 ／ 退房時間</div>
                    <div class="info-kv-value" style="font-size:12.5px;">IN ${esc(h.checkIn || '15:00')}<br>OUT ${esc(h.checkOut || '10:00')}</div>
                  </div>
                  <div class="info-kv">
                    <div class="info-kv-label">飯店電話</div>
                    <div class="info-kv-value" style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                      <span>${esc(h.phone || '—')}</span>
                      ${h.phone ? `<button type="button" class="btn btn-xs btn-outline" data-copy="${esc(h.phone)}" data-copy-label="飯店電話">複製</button>` : ''}
                    </div>
                  </div>
                  <div class="info-kv">
                    <div class="info-kv-label">Wi-Fi 帳密</div>
                    <div class="info-kv-value" style="font-size:12px;">
                      ${esc(h.wifiSsid || '—')}
                      ${h.wifiPass ? `<div style="display:flex;align-items:center;gap:5px;margin-top:2px;"><span>🔑 ${esc(h.wifiPass)}</span><button type="button" class="btn btn-xs btn-outline" data-copy="${esc(h.wifiPass)}" data-copy-label="Wi-Fi 密碼">複製</button></div>` : ''}
                    </div>
                  </div>
                </div>

                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px;">
                  <div class="mapcode-box">
                    <span class="mapcode-label">MapCode</span>
                    <span class="mapcode-val">${esc(h.mapCode || '未設')}</span>
                    ${h.mapCode ? `<button type="button" class="btn btn-xs btn-primary" data-copy="${esc(h.mapCode)}" data-copy-label="飯店 MapCode">複製</button>` : ''}
                    <button type="button" class="btn btn-xs btn-ghost" data-quick-mapcode="accommodation" data-item-id="${esc(h.id)}">✏️</button>
                  </div>
                  ${h.address ? `<button type="button" class="btn btn-xs btn-cream" data-copy="${esc(h.address)}" data-copy-label="飯店日文地址">📋 複製地址</button>` : ''}
                </div>

                <!-- Interactive Facility Checklist (Linked to Smart Packing Engine!) -->
                <div style="margin-top:14px;padding-top:12px;border-top:1px dashed var(--border-soft);">
                  <div style="font-size:13.5px;font-weight:800;margin-bottom:8px;">✨ 親子住宿設施檢核表（勾選即時連動行李清單）</div>
                  <div class="facility-grid">
                    ${HOTEL_FACILITY_DEFS.map((f) => {
                      const checked = !!h.facilities?.[f.key];
                      return `
                        <label class="facility-chip ${checked ? 'active' : ''}">
                          <input type="checkbox" data-hotel-fac="${esc(h.id)}" data-fac-key="${f.key}" ${checked ? 'checked' : ''} />
                          <span>${f.icon} ${f.label}</span>
                        </label>
                      `;
                    }).join('')}
                  </div>
                </div>

                <!-- Nearby 5-Minute Life Circle -->
                <div style="margin-top:14px;padding:12px;background:var(--bg-page);border-radius:14px;font-size:12.5px;display:grid;gap:5px;">
                  <div style="font-weight:800;font-size:13px;color:var(--text-main);">🏪 周邊 5 分鐘生活圈＆急診備忘</div>
                  <div><strong>24H 超商：</strong>${esc(h.nearby5min?.convenience || '未填寫')}</div>
                  <div><strong>超市／藥妝：</strong>${esc(h.nearby5min?.supermarket || '未填寫')}</div>
                  <div><strong>停車場：</strong>${esc(h.nearby5min?.parking || '未填寫')}</div>
                  <div style="color:var(--alert-deep);"><strong>🏥 夜間小兒科急診：</strong>${esc(h.nearby5min?.pediatric || '撥打 #8000 小兒急診諮詢或 119')}</div>
                </div>
              </article>
            `;
                  return wrapSwipeDeletable({ type: 'hotel', id: h.id, html: hotelInnerHtml });
                })
                .join('')
        }
      </div>
    </div>
  `;

  // Bind Tab 3 Events
  root.querySelectorAll('[data-choose-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const route = AIRPORT_ROUTES.find((r) => r.id === btn.dataset.chooseRoute);
      if (!route) return;
      state.tripInfo.selectedAirportRouteId = route.id;
      state.tripInfo.flightSearch.from = route.fromCode;
      state.tripInfo.flightSearch.to = route.toCode;
      state.tripInfo.updatedAt = nowIso();
      state.tripInfo.flightSearch.updatedAt = nowIso();
      commitState(true);
      showToast(`✅ 已選定「${route.label}」並同步帶入航班查詢器！`);
    });
  });

  const syncFlightSearchFromInputs = () => {
    state.tripInfo.flightSearch = {
      from: root.querySelector('#fsFrom').value,
      to: root.querySelector('#fsTo').value,
      departDate: root.querySelector('#fsDep').value,
      returnDate: root.querySelector('#fsRet').value,
      adults: Number(root.querySelector('#fsAdults').value) || 2,
      children: Number(root.querySelector('#fsChildren').value) || 0,
      updatedAt: nowIso()
    };
    commitState(false);
    return state.tripInfo.flightSearch;
  };

  root.querySelector('#openGoogleFlightsBtn')?.addEventListener('click', () => {
    const cur = syncFlightSearchFromInputs();
    const { googleFlightsUrl } = buildFlightSearchUrls(cur);
    window.open(googleFlightsUrl, '_blank', 'noopener');
    showToast(`✈️ 已開啟 Google Flights（${cur.from} → ${cur.to}）`);
  });

  root.querySelector('#openSkyscannerBtn')?.addEventListener('click', () => {
    const cur = syncFlightSearchFromInputs();
    const { skyscannerUrl } = buildFlightSearchUrls(cur);
    window.open(skyscannerUrl, '_blank', 'noopener');
    showToast(`🔎 已開啟 Skyscanner（${cur.from} → ${cur.to}）`);
  });

  root.querySelector('#editFlightsBtn')?.addEventListener('click', () => openFlightsModal());

  root.querySelectorAll('[data-toggle-transfer]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const leg = chk.dataset.toggleTransfer;
      state.tripInfo.airportTransfer[leg].booked = chk.checked;
      state.tripInfo.airportTransfer.updatedAt = nowIso();
      commitState(true);
      showToast(chk.checked ? '✅ 已標記機場接送「完成預約」' : '⏰ 已標記為待預約，將於主頁頂部提醒');
      if (state.integrations?.calendarUrl) {
        triggerCalendarSync({ entityType: 'transfer', entityId: leg, userTriggered: false });
      }
    });
  });

  root.querySelectorAll('[data-edit-transfer]').forEach((btn) => {
    btn.addEventListener('click', () => openTransferModal(btn.dataset.editTransfer));
  });

  root.querySelector('#toggleJapanCharterChk')?.addEventListener('change', (e) => {
    if (!state.tripInfo.japanCharter) state.tripInfo.japanCharter = {};
    state.tripInfo.japanCharter.booked = e.target.checked;
    state.tripInfo.japanCharter.updatedAt = nowIso();
    commitState(true);
    showToast(e.target.checked ? '✅ 已標記橫濱→成田包車「已預訂」' : '⏰ 已標記為待預訂');
  });

  root.querySelector('#editJapanCharterBtn')?.addEventListener('click', () => openJapanCharterModal());

  root.querySelector('#addHotelBtn')?.addEventListener('click', () => openHotelModal(null));

  root.querySelectorAll('[data-edit-hotel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const h = state.accommodation.find((x) => x.id === btn.dataset.editHotel);
      if (h) openHotelModal(h);
    });
  });

  root.querySelectorAll('[data-driver-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const h = state.accommodation.find((x) => x.id === btn.dataset.driverCard);
      if (!h) return;
      openBigCard(
        '🚕 給導航／司機看大字卡',
        `
        <div style="font-size:14px;font-weight:800;color:var(--text-sub);">請載我們到這間飯店 / このホテルまでお願いします</div>
        <div class="bigcard-jp-huge">${esc(h.jpName || h.name)}</div>
        <div class="bigcard-sub-huge">📍 ${esc(h.address || '未填寫地址')}</div>
        <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;">
          ${h.phone ? `<div class="bigcard-sub-huge">📞 ${esc(h.phone)}</div>` : ''}
        </div>
        ${
          h.mapCode
            ? `<div><div style="font-size:13px;font-weight:800;color:var(--text-sub);margin-bottom:4px;">車機導航 MapCode</div><div class="bigcard-mapcode-huge">${esc(h.mapCode)}</div></div>`
            : ''
        }
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;">
          ${h.mapCode ? `<button type="button" class="btn btn-primary" id="bigCardCopyMc">📋 複製 MapCode</button>` : ''}
          ${h.address ? `<button type="button" class="btn btn-cream" id="bigCardCopyAddr">📋 複製日文地址</button>` : ''}
        </div>
      `
      );
      document.getElementById('bigCardCopyMc')?.addEventListener('click', () => copyText(h.mapCode, 'MapCode'));
      document.getElementById('bigCardCopyAddr')?.addEventListener('click', () => copyText(h.address, '飯店地址'));
    });
  });

  root.querySelectorAll('[data-hotel-fac]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const h = state.accommodation.find((x) => x.id === chk.dataset.hotelFac);
      if (!h) return;
      if (!h.facilities) h.facilities = {};
      h.facilities[chk.dataset.facKey] = chk.checked;
      h.updatedAt = nowIso();
      commitState(true);
      showToast('✨ 已更新飯店設施，並同步更新「準備」頁智慧行李建議！');
    });
  });

  bindCommonCopyAndMapcode(root);
  bindSwipeDeleteHandlers(root);
}

/* ==========================================================================
   TAB 4: 親子美食、百貨／Outlet 與母嬰採買
   ========================================================================== */
function renderFoodShopTab() {
  const root = document.getElementById('foodShopRoot');
  if (!root) return;

  const rate = Number(state.exchangeRate) || 0.215;
  const shopItems = (state.shoppingList || []).filter((i) => !i.deleted);
  const totalJpy = shopItems.reduce((sum, i) => sum + (Number(i.priceJpy) || 0) * (Number(i.qty) || 1), 0);
  const boughtJpy = shopItems
    .filter((i) => i.bought)
    .reduce((sum, i) => sum + (Number(i.priceJpy) || 0) * (Number(i.qty) || 1), 0);
  const remainJpy = totalJpy - boughtJpy;

  let restaurants = (state.restaurants || []).filter((r) => !r.deleted);
  if (ui.onlyFavoriteRest) restaurants = restaurants.filter((r) => r.favorite);
  if (ui.activeRestTag !== 'all') {
    restaurants = restaurants.filter((r) => Array.isArray(r.tags) && r.tags.includes(ui.activeRestTag));
  }

  const shoppingPlaces = (state.shoppingPlaces || []).filter((p) => !p.deleted);

  root.innerHTML = `
    <div class="fold-grid">
      <!-- LEFT COLUMN: Baby Shopping List & JPY/TWD Converter -->
      <div class="fold-col">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">🧸 母嬰採買待購清單</h3>
              <p class="card-subtitle">夫妻同步核對尿布、副食品與戰利品預算</p>
            </div>
            <button type="button" class="btn btn-xs btn-primary" id="addShopItemBtn">＋ 新增</button>
          </div>

          <div class="currency-bar">
            <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;">
              <span>💱</span>
              <span>匯率 1 JPY =</span>
              <input type="number" step="0.001" min="0.05" max="1" class="rate-input" id="exchangeRateInput" value="${rate}" />
              <span>TWD</span>
            </div>
            <div style="text-align:right;font-size:12.5px;">
              <div><strong>總預算：</strong>¥${totalJpy.toLocaleString()} <span style="color:var(--coral-deep);font-weight:800;">(NT$${Math.round(totalJpy * rate).toLocaleString()})</span></div>
              <div style="color:var(--text-sub);">待買 ¥${remainJpy.toLocaleString()} ・已買 ¥${boughtJpy.toLocaleString()}</div>
            </div>
          </div>

          <div>
            ${
              shopItems.length === 0
                ? `<div style="text-align:center;padding:18px;color:var(--text-sub);font-size:13px;">清單還是空的，點右上角「＋ 新增」把西松屋必買加進來！</div>`
                : shopItems
                    .map((item) => {
                      const subJpy = (Number(item.priceJpy) || 0) * (Number(item.qty) || 1);
                      const subTwd = Math.round(subJpy * rate);
                      return `
                    <div class="shop-item-row ${item.bought ? 'bought' : ''}">
                      <label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;flex:1;">
                        <input type="checkbox" style="width:19px;height:19px;accent-color:var(--sage);margin-top:2px;" data-toggle-buy="${esc(item.id)}" ${item.bought ? 'checked' : ''} />
                        <div>
                          <div class="shop-item-name" style="font-weight:800;font-size:14px;">${esc(item.name)} <span class="badge badge-cream">×${item.qty || 1}</span></div>
                          <div style="font-size:12px;color:var(--text-sub);">${esc(item.category || '採買')}${item.note ? `・${esc(item.note)}` : ''}</div>
                        </div>
                      </label>
                      <div style="text-align:right;flex-shrink:0;">
                        <div style="font-weight:900;font-size:14px;">¥${subJpy.toLocaleString()}</div>
                        <div style="font-size:11.5px;color:var(--coral-deep);font-weight:700;">≈ NT$${subTwd.toLocaleString()}</div>
                        <div style="margin-top:4px;display:flex;gap:4px;justify-content:flex-end;">
                          <button type="button" class="btn btn-xs btn-ghost" data-edit-buy="${esc(item.id)}">✏️</button>
                          <button type="button" class="btn btn-xs btn-ghost" data-del-buy="${esc(item.id)}">🗑️</button>
                        </div>
                      </div>
                    </div>
                  `;
                    })
                    .join('')
            }
          </div>
        </div>
      </div>

      <!-- RIGHT COLUMN: Family Restaurants & Outlets/Baby Stores -->
      <div class="fold-col">
        <!-- Family Friendly Restaurants -->
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">🍽️ 親子友善餐廳清單</h3>
              <p class="card-subtitle">含必點菜色、避排隊撇步與 MapCode</p>
            </div>
            <button type="button" class="btn btn-xs btn-primary" id="addRestBtn">＋ 新增餐廳</button>
          </div>

          <div class="scroll-pills" style="margin-bottom:12px;">
            <button type="button" class="filter-pill ${ui.activeRestTag === 'all' && !ui.onlyFavoriteRest ? 'active' : ''}" data-rest-tag="all">全部餐廳</button>
            <button type="button" class="filter-pill ${ui.onlyFavoriteRest ? 'active' : ''}" id="toggleFavRestBtn">❤️ 我的收藏</button>
            ${RESTAURANT_TAGS.map(
              (t) => `<button type="button" class="filter-pill ${ui.activeRestTag === t ? 'active-sage' : ''}" data-rest-tag="${esc(t)}">${esc(t)}</button>`
            ).join('')}
          </div>

          <div style="display:flex;flex-direction:column;gap:11px;">
            ${
              restaurants.length === 0
                ? `<div class="card-cream" style="padding:18px;border-radius:14px;text-align:center;color:var(--text-sub);">沒有符合篩選條件的餐廳。</div>`
                : restaurants
                    .map(
                      (r) => `
                  <div style="background:var(--bg-page);border:1px solid var(--border-soft);border-radius:16px;padding:13px;">
                    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                      <div>
                        <span class="badge badge-coral">${esc(r.area || '富士山')}</span>
                        <h4 style="margin:4px 0 0;font-size:15.5px;font-weight:800;">${esc(r.name)}</h4>
                      </div>
                      <button type="button" class="heart-btn" data-fav-rest="${esc(r.id)}" title="愛心收藏">${r.favorite ? '❤️' : '🤍'}</button>
                    </div>
                    <div class="pill-row" style="margin:7px 0;">
                      ${(Array.isArray(r.tags) ? r.tags : []).map((t) => `<span class="badge badge-sage">✓ ${esc(t)}</span>`).join('')}
                    </div>
                    <div style="font-size:12.8px;margin-bottom:4px;"><strong>🌟 推薦必點：</strong>${esc(r.mustOrder || '—')}</div>
                    <div style="font-size:12.5px;color:var(--text-sub);margin-bottom:9px;"><strong>⏱️ 避排隊撇步：</strong>${esc(r.queueTip || '—')}</div>
                    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:7px;">
                      <div class="mapcode-box" style="padding:3px 8px;">
                        <span class="mapcode-label">MC</span>
                        <span class="mapcode-val" style="font-size:14px;">${esc(r.mapCode || '未設')}</span>
                        ${r.mapCode ? `<button type="button" class="btn btn-xs btn-primary" data-copy="${esc(r.mapCode)}" data-copy-label="餐廳 MapCode">複製</button>` : ''}
                        <button type="button" class="btn btn-xs btn-ghost" data-quick-mapcode="restaurants" data-item-id="${esc(r.id)}">✏️</button>
                      </div>
                      <a class="btn btn-xs btn-sage" href="${esc(getGoogleMapsUrl(r))}" target="_blank" rel="noopener">🧭 導航</a>
                      <button type="button" class="btn btn-xs btn-cream" data-edit-rest="${esc(r.id)}">編輯</button>
                      <button type="button" class="btn btn-xs btn-ghost" data-del-rest="${esc(r.id)}">刪除</button>
                    </div>
                  </div>
                `
                    )
                    .join('')
            }
          </div>
        </div>

        <!-- Department Stores, Outlets & Baby Stores -->
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">🛍️ 百貨、Outlet 與母嬰用品店專區</h3>
              <p class="card-subtitle">育嬰室等級、調乳熱水、推車租借、退稅與停車折抵</p>
            </div>
            <button type="button" class="btn btn-xs btn-cream" id="addShopPlaceBtn">＋ 新增</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:11px;">
            ${shoppingPlaces
              .map(
                (p) => `
              <div style="background:var(--bg-page);border:1px solid var(--border-soft);border-radius:16px;padding:13px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <div>
                    <span class="badge badge-amber">${esc(p.type || '商場')}・${esc(p.area || '')}</span>
                    <h4 style="margin:4px 0 0;font-size:15.5px;font-weight:800;">${esc(p.name)}</h4>
                  </div>
                  <a class="btn btn-xs btn-sage" href="${esc(getGoogleMapsUrl(p))}" target="_blank" rel="noopener">🧭 導航</a>
                </div>
                <div style="font-size:12.6px;display:grid;gap:4px;margin:8px 0;">
                  <div><strong>🤱 育嬰室等級：</strong>${esc(p.nursingGrade || '—')}</div>
                  <div><strong>🍼 調乳熱水：</strong>${esc(p.hotWater || '—')}</div>
                  <div><strong>🛞 推車租借：</strong>${esc(p.strollerRental || '—')}</div>
                  <div><strong>🏷️ 退稅樓層規則：</strong>${esc(p.taxFree || '—')}</div>
                  <div><strong>🅿️ 停車折抵：</strong>${esc(p.parkingRule || '—')}</div>
                </div>
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:7px;">
                  <div class="mapcode-box" style="padding:3px 8px;">
                    <span class="mapcode-label">MC</span>
                    <span class="mapcode-val" style="font-size:14px;">${esc(p.mapCode || '未設')}</span>
                    ${p.mapCode ? `<button type="button" class="btn btn-xs btn-primary" data-copy="${esc(p.mapCode)}" data-copy-label="商場 MapCode">複製</button>` : ''}
                    <button type="button" class="btn btn-xs btn-ghost" data-quick-mapcode="shoppingPlaces" data-item-id="${esc(p.id)}">✏️</button>
                  </div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  // Bind Tab 4 Events
  root.querySelector('#exchangeRateInput')?.addEventListener('change', (e) => {
    const val = parseFloat(e.target.value);
    if (!Number.isNaN(val) && val > 0) {
      state.exchangeRate = val;
      commitState(true);
      showToast(`💱 匯率已更新為 ${val}`);
    }
  });

  root.querySelector('#addShopItemBtn')?.addEventListener('click', () => openShopItemModal(null));

  root.querySelectorAll('[data-toggle-buy]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const it = state.shoppingList.find((x) => x.id === chk.dataset.toggleBuy);
      if (it) {
        it.bought = chk.checked;
        it.updatedAt = nowIso();
        commitState(true);
      }
    });
  });

  root.querySelectorAll('[data-edit-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const it = state.shoppingList.find((x) => x.id === btn.dataset.editBuy);
      if (it) openShopItemModal(it);
    });
  });

  root.querySelectorAll('[data-del-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const it = state.shoppingList.find((x) => x.id === btn.dataset.delBuy);
      if (it) {
        it.deleted = true;
        it.updatedAt = nowIso();
        commitState(true);
        showToast('已刪除採買項目');
      }
    });
  });

  root.querySelectorAll('[data-rest-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.activeRestTag = btn.dataset.restTag;
      if (ui.activeRestTag === 'all') ui.onlyFavoriteRest = false;
      renderFoodShopTab();
    });
  });

  root.querySelector('#toggleFavRestBtn')?.addEventListener('click', () => {
    ui.onlyFavoriteRest = !ui.onlyFavoriteRest;
    renderFoodShopTab();
  });

  root.querySelectorAll('[data-fav-rest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const r = state.restaurants.find((x) => x.id === btn.dataset.favRest);
      if (r) {
        r.favorite = !r.favorite;
        r.updatedAt = nowIso();
        commitState(true);
      }
    });
  });

  root.querySelector('#addRestBtn')?.addEventListener('click', () => openRestaurantModal(null));
  root.querySelectorAll('[data-edit-rest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const r = state.restaurants.find((x) => x.id === btn.dataset.editRest);
      if (r) openRestaurantModal(r);
    });
  });
  root.querySelectorAll('[data-del-rest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const r = state.restaurants.find((x) => x.id === btn.dataset.delRest);
      if (r && confirm(`確定要刪除餐廳「${r.name}」嗎？`)) {
        r.deleted = true;
        r.updatedAt = nowIso();
        commitState(true);
      }
    });
  });

  root.querySelector('#addShopPlaceBtn')?.addEventListener('click', () => openShopPlaceModal());

  bindCommonCopyAndMapcode(root);
}

/* ==========================================================================
   TAB 5: 智慧連動行李清單、注意事項與手指救急卡
   ========================================================================== */
function renderPrepareTab() {
  const root = document.getElementById('prepareRoot');
  if (!root) return;

  const weatherSummary = ui.weatherData?.advice || null;
  const suggestions = computeSmartPackingSuggestions(state, weatherSummary);

  const allPacking = (state.packingList || []).filter((p) => !p.deleted);
  const doneCount = allPacking.filter((p) => p.checked).length;
  const pct = allPacking.length > 0 ? Math.round((doneCount / allPacking.length) * 100) : 0;

  const filteredPacking =
    ui.activePackingCat === 'all'
      ? allPacking
      : allPacking.filter((p) => p.category === ui.activePackingCat);

  const catLabelMap = Object.fromEntries(PACKING_CATEGORIES.map((c) => [c.key, c.label]));

  root.innerHTML = `
    <div class="fold-grid fold-grid-equal">
      <!-- LEFT COLUMN: Smart Packing Engine + Family Packing Checklist -->
      <div class="fold-col" id="packingSection">
        <!-- Smart Suggestions Engine -->
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">✨ 智慧情境建議引擎</h3>
              <p class="card-subtitle">自動連動「機酒」飯店設施與「行程」富士山天氣預報</p>
            </div>
            ${
              (state.smartPackingDismissed || []).length > 0
                ? `<button type="button" class="btn btn-xs btn-ghost" id="resetSmartDismissBtn">恢復已忽略</button>`
                : ''
            }
          </div>

          ${
            suggestions.length === 0
              ? `<div class="card-sage" style="padding:13px;border-radius:14px;font-size:13px;color:var(--sage-deep);font-weight:700;">
                  🎉 太棒了！目前飯店設施與富士山天氣對應的推薦物品都已納入您的行李清單中。
                 </div>`
              : `
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${suggestions
                .map(
                  (s) => `
                <div class="smart-sug-card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                    <span style="font-weight:800;font-size:13.5px;color:var(--text-main);">${esc(s.triggerLabel)}</span>
                    <button type="button" class="btn btn-xs btn-ghost" data-dismiss-smart="${esc(s.id)}">忽略</button>
                  </div>
                  <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;">
                    ${s.items
                      .map(
                        (it, idx) => `
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(255,255,255,0.8);padding:7px 10px;border-radius:10px;font-size:13px;">
                        <span>${esc(it.text)} <small style="color:var(--text-sub);">(${catLabelMap[it.category] || '共同'})</small></span>
                        <button type="button" class="btn btn-xs btn-sage" data-add-smart-one="${esc(s.id)}" data-item-idx="${idx}">＋ 加入</button>
                      </div>
                    `
                      )
                      .join('')}
                  </div>
                  <button type="button" class="btn btn-sm btn-primary btn-block" data-add-smart-all="${esc(s.id)}">＋ 一鍵全部加入正式行李清單</button>
                </div>
              `
                )
                .join('')}
            </div>
          `
          }
        </div>

        <!-- Family Packing Checklist -->
        <div class="card">
          <div class="card-header" style="margin-bottom:6px;">
            <div>
              <h3 class="card-title">🎒 家庭分工行李清單</h3>
              <p class="card-subtitle">已完成 ${doneCount} / ${allPacking.length} 項（${pct}%）</p>
            </div>
            <span class="badge badge-sage" style="font-size:13px;">${pct}%</span>
          </div>

          <div class="progress-track">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>

          <!-- Quick Add Form -->
          <form id="quickAddPackingForm" style="display:flex;gap:7px;margin:12px 0;flex-wrap:wrap;">
            <input type="text" class="form-control" id="newPackingText" placeholder="輸入要帶的物品（例如：寶寶防曬乳）" style="flex:1;min-width:160px;" required />
            <select class="form-control" id="newPackingCat" style="width:auto;">
              ${PACKING_CATEGORIES.filter((c) => c.key !== 'all')
                .map((c) => `<option value="${c.key}" ${ui.activePackingCat === c.key ? 'selected' : ''}>${c.label}</option>`)
                .join('')}
            </select>
            <button type="submit" class="btn btn-primary">＋ 新增</button>
          </form>

          <div class="scroll-pills" style="margin-bottom:8px;">
            ${PACKING_CATEGORIES.map(
              (c) => `
              <button type="button" class="filter-pill ${ui.activePackingCat === c.key ? 'active' : ''}" data-pack-cat="${c.key}">
                ${c.label}
              </button>
            `
            ).join('')}
          </div>

          <div style="display:flex;flex-direction:column;gap:4px;">
            ${
              filteredPacking.length === 0
                ? `<div style="text-align:center;padding:18px;color:var(--text-sub);font-size:13px;">此分類目前沒有行李項目。</div>`
                : filteredPacking
                    .map((p) =>
                      wrapSwipeDeletable({
                        type: 'packing',
                        id: p.id,
                        rowMode: true,
                        html: `
                  <div class="packing-row ${p.checked ? 'checked' : ''}" style="border-bottom:none;padding:10px 8px;">
                    <label class="packing-label">
                      <input type="checkbox" data-toggle-pack="${esc(p.id)}" ${p.checked ? 'checked' : ''} />
                      <span class="packing-text">${esc(p.text)}</span>
                      <span class="badge badge-cream" style="margin-left:auto;font-size:10.5px;">${catLabelMap[p.category] || '共同'}</span>
                    </label>
                    <span class="swipe-del-hint-tag">←</span>
                  </div>
                `
                      })
                    )
                    .join('')
            }
          </div>
        </div>
      </div>

      <!-- RIGHT COLUMN: Japanese Finger-Pointing Cards & Mt. Fuji Self-Drive Tips -->
      <div class="fold-col">
        <!-- Finger Pointing Cards -->
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">🗣️ 親子自駕手指日語大字卡</h3>
              <p class="card-subtitle">點擊即全螢幕放大給日本店員看，支援日語語音朗讀</p>
            </div>
          </div>
          <div class="finger-grid">
            ${FINGER_CARDS.map(
              (fc) => `
              <button type="button" class="finger-card-btn" data-open-finger="${fc.id}">
                <div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
                  <span style="font-size:24px;">${fc.icon}</span>
                  <span class="badge badge-coral">${esc(fc.category)}</span>
                </div>
                <div style="font-size:14.5px;font-weight:800;color:var(--text-main);">${esc(fc.title)}</div>
                <div style="font-size:12px;color:var(--text-sub);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">${esc(fc.jp)}</div>
              </button>
            `
            ).join('')}
          </div>
        </div>

        <!-- Mt. Fuji Self-Drive & Family Precautions -->
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">⚠️ 富士山自駕與親子注意事項</h3>
              <p class="card-subtitle">右駕口訣、山區霧氣雪胎、海關副食品與緊急聯絡</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:11px;">
            ${DRIVING_AND_FAMILY_TIPS.map(
              (tip) => `
              <div style="background:var(--bg-page);border-left:4px solid ${tip.color};border-radius:14px;padding:12px 14px;">
                <div style="font-weight:900;font-size:14.5px;margin-bottom:6px;">${tip.icon} ${esc(tip.title)}</div>
                <ul style="margin:0;padding-left:18px;font-size:13px;display:grid;gap:5px;color:var(--text-main);">
                  ${tip.items.map((line) => `<li>${esc(line)}</li>`).join('')}
                </ul>
              </div>
            `
            ).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  // Bind Tab 5 Events
  root.querySelector('#resetSmartDismissBtn')?.addEventListener('click', () => {
    state.smartPackingDismissed = [];
    commitState(true);
    showToast('已重新顯示所有智慧行李建議');
  });

  root.querySelectorAll('[data-dismiss-smart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.dismissSmart;
      if (!state.smartPackingDismissed.includes(sid)) {
        state.smartPackingDismissed.push(sid);
        commitState(true);
      }
    });
  });

  root.querySelectorAll('[data-add-smart-one]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sug = suggestions.find((s) => s.id === btn.dataset.addSmartOne);
      const item = sug?.items[Number(btn.dataset.itemIdx)];
      if (!item) return;
      state.packingList.unshift({
        id: generateId('pack'),
        text: item.text,
        category: item.category,
        checked: false,
        updatedAt: nowIso(),
        deleted: false
      });
      commitState(true);
      showToast(`🎒 已加入行李清單：${item.text}`);
    });
  });

  root.querySelectorAll('[data-add-smart-all]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sug = suggestions.find((s) => s.id === btn.dataset.addSmartAll);
      if (!sug) return;
      const ts = nowIso();
      sug.items.forEach((item) => {
        state.packingList.unshift({
          id: generateId('pack'),
          text: item.text,
          category: item.category,
          checked: false,
          updatedAt: ts,
          deleted: false
        });
      });
      commitState(true);
      showToast(`✨ 已將 ${sug.items.length} 項推薦物品全部加入行李清單！`);
    });
  });

  root.querySelector('#quickAddPackingForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = root.querySelector('#newPackingText');
    const cat = root.querySelector('#newPackingCat').value;
    const text = input.value.trim();
    if (!text) return;
    state.packingList.unshift({
      id: generateId('pack'),
      text,
      category: cat,
      checked: false,
      updatedAt: nowIso(),
      deleted: false
    });
    commitState(true);
    showToast(`已新增行李項目：${text}`);
  });

  root.querySelectorAll('[data-pack-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.activePackingCat = btn.dataset.packCat;
      renderPrepareTab();
    });
  });

  root.querySelectorAll('[data-toggle-pack]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const p = state.packingList.find((x) => x.id === chk.dataset.togglePack);
      if (p) {
        p.checked = chk.checked;
        p.updatedAt = nowIso();
        commitState(true);
      }
    });
  });

  bindSwipeDeleteHandlers(root);

  root.querySelectorAll('[data-open-finger]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fc = FINGER_CARDS.find((c) => c.id === btn.dataset.openFinger);
      if (!fc) return;
      openBigCard(
        `🗣️ 手指日語卡・${fc.category}`,
        `
        <div style="font-size:15px;font-weight:800;color:var(--coral-deep);">${fc.icon} ${esc(fc.title)}</div>
        <div class="bigcard-jp-huge">${esc(fc.jp)}</div>
        <div style="font-size:15px;color:var(--text-sub);">${esc(fc.kana)}</div>
        <div class="bigcard-sub-huge" style="color:var(--text-main);border-top:2px dashed var(--border-soft);padding-top:14px;">
          🇹🇼 ${esc(fc.zh)}
        </div>
        ${
          fc.extraJp
            ? `
          <div style="background:var(--bg-page);border-radius:18px;padding:14px 16px;">
            <div style="font-size:12px;font-weight:800;color:var(--text-sub);margin-bottom:4px;">補充一句</div>
            <div style="font-size:clamp(20px,4vw,30px);font-weight:900;color:var(--text-main);">${esc(fc.extraJp)}</div>
            <div style="font-size:14px;color:var(--text-sub);margin-top:3px;">${esc(fc.extraZh)}</div>
          </div>
        `
            : ''
        }
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="speakJpBtn">🔊 朗讀日語</button>
          <button type="button" class="btn btn-cream" id="copyJpBtn">📋 複製日文</button>
        </div>
      `
      );

      document.getElementById('speakJpBtn')?.addEventListener('click', () => {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(fc.jp);
          u.lang = 'ja-JP';
          u.rate = 0.9;
          window.speechSynthesis.speak(u);
        } else {
          showToast('此瀏覽器不支援語音朗讀，請直接展示螢幕給店員看');
        }
      });
      document.getElementById('copyJpBtn')?.addEventListener('click', () => copyText(fc.jp, '日文句子'));
    });
  });
}

/* ==========================================================================
   TAB 5D (Hub Sub-Tab 4): 🌸 櫻花情報（四月櫻花開花預測追蹤專區）
   ========================================================================== */
function renderSakuraTab() {
  const root = document.getElementById('sakuraRoot');
  if (!root) return;

  if (!state.sakuraTracker) {
    state.sakuraTracker = { id: 'sakura_main', updatedAt: nowIso(), customNotes: [], aiForecast: null };
  }
  const tracker = state.sakuraTracker;
  const customNotes = (tracker.customNotes || [])
    .filter((n) => n && !n.deleted)
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const aiRes = tracker.aiForecast;
  const hasGeminiKey = Boolean(String(state.integrations?.geminiApiKey || '').trim());

  const formatShortTime = (iso) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString('zh-TW', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch {
      return '';
    }
  };

  root.innerHTML = `
    <!-- 3 月下旬賞櫻重點提示 & AI 即時預報 -->
    <div class="sakura-season-banner">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:15.5px;font-weight:700;color:var(--text-main);">🌸 3 月下旬櫻花情報（南足柄早櫻・橫濱・御殿場）</div>
          <div style="font-size:12.8px;color:var(--text-sub);margin-top:3px;line-height:1.6;">
            鎖定本趟 3/20–3/27 三大花區：<strong style="color:var(--coral-deep);">3/21 南足柄春めき早櫻</strong>（條件式繞行）、<strong style="color:var(--coral-deep);">3/24 & 3/26 橫濱根岸森林公園＋新港パーク摩天輪櫻花</strong>（主場），以及花期偏早時可加碼 <strong style="color:var(--coral-deep);">御殿場秩父宮枝垂櫻</strong>。
          </div>
        </div>
        <span class="badge badge-coral">3 月下旬三區追蹤</span>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:4px;">
        <button type="button" class="btn btn-ai-sparkle btn-sm" id="sakuraAiFetchBtn" ${ui.sakuraAiLoading ? 'disabled' : ''}>
          ${ui.sakuraAiLoading ? '⏳ 查詢中...' : '✨ AI 查詢 3 月下旬南足柄／橫濱櫻花預報'}
        </button>
        ${
          !hasGeminiKey
            ? `<button type="button" class="btn btn-cream btn-xs" id="sakuraOpenAiSettingsBtn">⚙️ 設定 Gemini API Key</button>`
            : `<span style="font-size:11.5px;color:var(--text-sub);">透過 Google 搜尋即時彙整開花日與滿開期</span>`
        }
      </div>

      ${
        ui.sakuraAiStatus
          ? ui.sakuraAiLoading
            ? `<div class="ai-status-box is-loading" style="margin-top:2px;">${esc(ui.sakuraAiStatus)}</div>`
            : `<div style="margin-top:2px;">${renderAiErrorBoxHtml(ui.sakuraAiStatus, ui.sakuraAiErrorDetails)}</div>`
          : ''
      }

      ${
        aiRes
          ? `
          <div class="sakura-ai-result">
            ${
              aiRes.searchUsed === false
                ? `<div class="ai-tip-banner is-ig" style="font-size:12px;">ℹ️ 目前以免費版 AI 模式評估（未即時聯網），最新花況請點下方日本氣象網站再次確認。</div>`
                : ''
            }
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <strong style="color:var(--coral-deep);font-size:13.5px;">✨ AI 預報摘要（${esc(aiRes.year || '')}）</strong>
              <span style="font-size:11px;color:var(--text-muted);">更新：${esc(formatShortTime(aiRes.updatedAt))}${aiRes.modelUsed ? ` ・ ${esc(aiRes.modelUsed)}` : ''}</span>
            </div>
            <div class="form-row-2" style="gap:8px;">
              <div class="detail-drawer-kv" style="background:var(--bg-card);">
                <span class="detail-drawer-label">預測開花日</span>
                <strong style="color:var(--text-main);">${esc(aiRes.bloomDate || '—')}</strong>
              </div>
              <div class="detail-drawer-kv" style="background:var(--bg-card);">
                <span class="detail-drawer-label">預測滿開期</span>
                <strong style="color:var(--coral-deep);">${esc(aiRes.fullBloomDate || '—')}</strong>
              </div>
            </div>
            ${aiRes.currentStatus ? `<div style="color:var(--text-main);line-height:1.6;"><strong>最新趨勢：</strong>${esc(aiRes.currentStatus)}</div>` : ''}
            ${aiRes.tripMatchAdvice ? `<div style="color:var(--text-sub);line-height:1.6;"><strong>行程對照建議：</strong>${esc(aiRes.tripMatchAdvice)}</div>` : ''}
            ${
              Array.isArray(aiRes.spots) && aiRes.spots.length
                ? `
                <div style="display:flex;flex-direction:column;gap:4px;padding-top:4px;border-top:1px dashed var(--border-soft);">
                  ${aiRes.spots
                    .map(
                      (sp) => `
                    <div style="font-size:12.4px;color:var(--text-main);">
                      <strong>${esc(sp.name || '')}</strong>：<span style="color:var(--text-sub);">${esc(sp.estimate || '')}</span>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              `
                : ''
            }
            ${
              Array.isArray(aiRes.sources) && aiRes.sources.length
                ? `
                <div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:4px;">
                  ${aiRes.sources
                    .map(
                      (src) => `
                    <a class="badge badge-cream" href="${esc(src.uri)}" target="_blank" rel="noopener" style="text-decoration:none;">
                      ↗ ${esc((src.title || src.uri).slice(0, 26))}
                    </a>
                  `
                    )
                    .join('')}
                </div>
              `
                : ''
            }
          </div>
        `
          : ''
      }
    </div>

    <!-- 6 大日本權威櫻花開花預測與即時花況網站 -->
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">日本權威櫻花預測與即時花況網站</div>
          <div class="card-subtitle">精選 6 個最準確的開花前線、網友實拍與在地祭典公告</div>
        </div>
        <span class="badge badge-cream">${SAKURA_SITES.length} 站直達</span>
      </div>
      <div class="sakura-site-grid">
        ${SAKURA_SITES.map(
          (site) => `
          <a class="sakura-site-card" href="${esc(site.url)}" target="_blank" rel="noopener">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <strong style="font-size:14px;color:var(--text-main);">${esc(site.name)}</strong>
              <span class="badge badge-coral">${esc(site.tag)}</span>
            </div>
            <div style="font-size:12.4px;color:var(--text-sub);line-height:1.55;">${esc(site.desc)}</div>
            <div style="font-size:11.5px;color:var(--coral-deep);font-weight:600;margin-top:auto;padding-top:2px;">
              開啟官網查看 ↗
            </div>
          </a>
        `
        ).join('')}
      </div>
    </div>

    <!-- 自訂賞櫻追蹤清單 & 花況筆記（支援雲端同步與左滑刪除） -->
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">自訂賞櫻追蹤清單與筆記</div>
          <div class="card-subtitle">收藏想追的實拍網址、IG 貼文或私房花點（雙端自動同步・左滑刪除）</div>
        </div>
        <span class="badge badge-sage">${customNotes.length} 筆</span>
      </div>

      <form id="sakuraNoteForm" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
        <div class="form-row-2">
          <input class="form-control" id="sakuraNoteTitle" placeholder="地點或追蹤標題（如：河口湖北岸櫻花迴廊）" required />
          <input class="form-control" id="sakuraNoteUrl" type="url" placeholder="網址（選填，https://...）" />
        </div>
        <div style="display:flex;gap:8px;">
          <input class="form-control" id="sakuraNoteText" placeholder="花況筆記、推車路線或預計造訪時間（選填）" />
          <button type="submit" class="btn btn-primary btn-sm" style="flex-shrink:0;">＋ 新增</button>
        </div>
      </form>

      ${
        customNotes.length
          ? `<div style="display:flex;flex-direction:column;gap:8px;">
              ${customNotes
                .map((n) => {
                  const rowHtml = `
                    <div style="background:var(--bg-page);border:1px solid var(--border-soft);border-radius:14px;padding:11px 13px;display:flex;flex-direction:column;gap:5px;">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                        <strong style="font-size:13.8px;color:var(--text-main);">${esc(n.title)}</strong>
                        ${
                          n.url
                            ? `<a class="btn btn-xs btn-cream" href="${esc(n.url)}" target="_blank" rel="noopener">🔗 開啟連結</a>`
                            : ''
                        }
                      </div>
                      ${n.note ? `<div style="font-size:12.6px;color:var(--text-sub);line-height:1.55;">${esc(n.note)}</div>` : ''}
                    </div>
                  `;
                  return wrapSwipeDeletable({
                    type: 'sakura-note',
                    id: n.id,
                    rowMode: true,
                    html: rowHtml
                  });
                })
                .join('')}
            </div>`
          : `<div class="empty-state" style="padding:18px 12px;">還沒有自訂賞櫻筆記，上方可新增想追蹤的實拍網址或賞櫻提醒！</div>`
      }
    </div>
  `;

  root.querySelector('#sakuraOpenAiSettingsBtn')?.addEventListener('click', () => {
    openSettingsModal('ai');
  });

  root.querySelector('#sakuraAiFetchBtn')?.addEventListener('click', async () => {
    const apiKey = String(state.integrations?.geminiApiKey || '').trim();
    if (!apiKey) {
      showToast('請先在「設定」填入您的 Gemini API Key，即可聯網查詢最新花況！');
      openSettingsModal('ai');
      return;
    }

    ui.sakuraAiLoading = true;
    ui.sakuraAiStatus = '正在呼叫 Gemini 查詢河口湖與富士山最新櫻花開花預報...';
    ui.sakuraAiErrorDetails = '';
    renderSakuraTab();

    try {
      const result = await fetchSakuraForecastWithGemini({
        apiKey,
        preferredModel: state.integrations?.geminiModel,
        enableSearch: state.integrations?.geminiEnableSearch !== false,
        tripStartDate: state.tripInfo?.startDate || '',
        tripEndDate: state.tripInfo?.endDate || '',
        onProgress: (msg) => {
          ui.sakuraAiStatus = msg;
          renderSakuraTab();
        }
      });
      state.sakuraTracker = {
        ...(state.sakuraTracker || { id: 'sakura_main', customNotes: [] }),
        aiForecast: result,
        updatedAt: nowIso()
      };
      ui.sakuraAiLoading = false;
      ui.sakuraAiStatus = '';
      ui.sakuraAiErrorDetails = '';
      commitState(true);
      showToast(result.searchUsed ? '🌸 已更新河口湖最新聯網櫻花預報！' : '🌸 已以免費版 AI 模式更新河口湖櫻花預估！');
    } catch (err) {
      ui.sakuraAiLoading = false;
      ui.sakuraAiStatus = err?.message || '查詢失敗，請稍後重試';
      ui.sakuraAiErrorDetails = err?.technicalDetails || '';
      renderSakuraTab();
    }
  });

  root.querySelector('#sakuraNoteForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = root.querySelector('#sakuraNoteTitle')?.value.trim() || '';
    const url = root.querySelector('#sakuraNoteUrl')?.value.trim() || '';
    const note = root.querySelector('#sakuraNoteText')?.value.trim() || '';
    if (!title) return;

    if (!Array.isArray(state.sakuraTracker.customNotes)) {
      state.sakuraTracker.customNotes = [];
    }
    state.sakuraTracker.customNotes.push({
      id: generateId('sakura_note'),
      title,
      url,
      note,
      updatedAt: nowIso(),
      deleted: false
    });
    state.sakuraTracker.updatedAt = nowIso();
    commitState(true);
    showToast('🌸 已新增賞櫻追蹤筆記（並同步雲端）');
  });

  bindSwipeDeleteHandlers(root);
}

/* ==========================================================================
   Common Copy & Inline Quick MapCode Editor Binding
   ========================================================================== */
function bindCommonCopyAndMapcode(container) {
  container.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      copyText(btn.dataset.copy, btn.dataset.copyLabel || '內容');
    });
  });

  container.querySelectorAll('[data-quick-mapcode]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const col = btn.dataset.quickMapcode;
      const id = btn.dataset.itemId;
      const item = (state[col] || []).find((x) => x.id === id);
      if (!item) return;

      openModal(
        '✏️ 快速校正 MapCode',
        `
        <form id="quickMcForm" style="display:flex;flex-direction:column;gap:12px;">
          <div style="font-size:13.5px;font-weight:800;">${esc(item.title || item.name)}</div>
          <div class="form-group">
            <label class="form-label">日本車機導航 MapCode（建議出發前以 JapanMapCode 確認）</label>
            <input type="text" class="form-control" id="quickMcInput" value="${esc(item.mapCode || '')}" placeholder="例如：161 360 444*25" />
          </div>
          <button type="submit" class="btn btn-primary btn-block">💾 儲存 MapCode</button>
        </form>
      `,
        (body) => {
          body.querySelector('#quickMcForm').addEventListener('submit', (ev) => {
            ev.preventDefault();
            item.mapCode = body.querySelector('#quickMcInput').value.trim();
            item.updatedAt = nowIso();
            commitState(true);
            closeModal();
            showToast('✅ MapCode 已更新');
          });
        }
      );
    });
  });

  container.querySelectorAll('[data-cal-retry-type]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerCalendarSync({
        entityType: btn.dataset.calRetryType,
        entityId: btn.dataset.calRetryId,
        userTriggered: true
      });
    });
  });
}

/* ==========================================================================
   CRUD Modals (Trip, Itinerary, Car Rental, Map Pin, Flights, Transfer, Hotel, Shop, Restaurant, Settings)
   ========================================================================== */
function openTripInfoModal() {
  const info = state.tripInfo;
  openModal(
    '🗻 編輯旅程基本資訊',
    `
    <form id="tripInfoForm" style="display:flex;flex-direction:column;gap:12px;">
      <div class="form-group">
        <label class="form-label">旅程名稱</label>
        <input type="text" class="form-control" id="tiTitle" value="${esc(info.title)}" required />
      </div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">出發日期</label>
          <input type="date" class="form-control" id="tiStart" value="${esc(info.startDate)}" required />
        </div>
        <div class="form-group">
          <label class="form-label">回程日期</label>
          <input type="date" class="form-control" id="tiEnd" value="${esc(info.endDate)}" required />
        </div>
      </div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">大人人數</label>
          <input type="number" min="1" class="form-control" id="tiAdults" value="${Number(info.adults) || 2}" />
        </div>
        <div class="form-group">
          <label class="form-label">小孩人數</label>
          <input type="number" min="0" class="form-control" id="tiChildren" value="${Number(info.children) || 1}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">親子備註（寶寶年齡、汽座需求等）</label>
        <input type="text" class="form-control" id="tiNote" value="${esc(info.childAgesNote || '')}" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">💾 儲存旅程設定</button>
    </form>
  `,
    (body) => {
      body.querySelector('#tripInfoForm').addEventListener('submit', (e) => {
        e.preventDefault();
        info.title = body.querySelector('#tiTitle').value.trim();
        info.startDate = body.querySelector('#tiStart').value;
        info.endDate = body.querySelector('#tiEnd').value;
        info.adults = Number(body.querySelector('#tiAdults').value) || 2;
        info.children = Number(body.querySelector('#tiChildren').value) || 0;
        info.childAgesNote = body.querySelector('#tiNote').value.trim();
        info.updatedAt = nowIso();
        commitState(true);
        closeModal();
        showToast('✅ 已更新旅程資訊');
      });
    }
  );
}

function openItineraryModal(existing, defaultDay = ui.selectedDay) {
  const item = existing || {
    day: defaultDay,
    time: '10:00',
    title: '',
    category: '親子景點',
    address: '',
    mapCode: '',
    parking: '',
    notes: '',
    tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
  };

  openModal(
    existing ? '✏️ 編輯行程卡片' : '➕ 新增行程卡片',
    `
    <form id="itinForm" style="display:flex;flex-direction:column;gap:11px;">
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">天數（Day）</label>
          <input type="number" min="1" max="30" class="form-control" id="itDay" value="${Number(item.day) || 1}" required />
        </div>
        <div class="form-group">
          <label class="form-label">時間</label>
          <input type="time" class="form-control" id="itTime" value="${esc(item.time || '10:00')}" required />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">景點／活動名稱</label>
        <input type="text" class="form-control" id="itTitle" value="${esc(item.title)}" placeholder="例如：河口湖音樂盒之森美術館" required />
      </div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">分類</label>
          <select class="form-control" id="itCat">
            ${['親子景點', '親子美食', '母嬰採買', '逛街採買', '自駕交通', '休息補給', '住宿休息']
              .map((c) => `<option value="${c}" ${item.category === c ? 'selected' : ''}>${c}</option>`)
              .join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">MapCode</label>
          <input type="text" class="form-control" id="itMc" value="${esc(item.mapCode || '')}" placeholder="161 360 444*25" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">地址（供 Google Maps 導航）</label>
        <input type="text" class="form-control" id="itAddr" value="${esc(item.address || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label">停車資訊</label>
        <input type="text" class="form-control" id="itPark" value="${esc(item.parking || '')}" placeholder="免費平面停車場 / 收費 ¥300" />
      </div>
      <div class="form-group">
        <label class="form-label">親子友善設施標籤</label>
        <div class="checkbox-grid">
          ${FAMILY_TAGS.map(
            (t) => `
            <label class="checkbox-pill">
              <input type="checkbox" name="itTag" value="${t.key}" ${item.tags?.[t.key] ? 'checked' : ''} />
              <span>${t.icon} ${t.label}</span>
            </label>
          `
          ).join('')}
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">備註筆記</label>
        <textarea class="form-control" id="itNotes">${esc(item.notes || '')}</textarea>
      </div>
      <button type="submit" class="btn btn-primary btn-block">💾 儲存行程</button>
      ${existing ? `<button type="button" class="btn btn-outline btn-block" id="modalDelItinBtn" style="color:var(--alert-deep);border-color:rgba(217,107,107,0.45);">🗑️ 刪除此筆行程</button>` : ''}
    </form>
  `,
    (body) => {
      body.querySelector('#modalDelItinBtn')?.addEventListener('click', () => {
        if (existing && confirm(`確定要刪除行程「${existing.title}」嗎？`)) {
          existing.deleted = true;
          existing.updatedAt = nowIso();
          commitState(true);
          closeModal();
          showToast(`🗑️ 已刪除行程「${existing.title}」`);
        }
      });

      body.querySelector('#itinForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const tags = {};
        FAMILY_TAGS.forEach((t) => {
          tags[t.key] = !!body.querySelector(`input[name="itTag"][value="${t.key}"]`)?.checked;
        });

        const payload = {
          day: Number(body.querySelector('#itDay').value) || 1,
          time: body.querySelector('#itTime').value,
          title: body.querySelector('#itTitle').value.trim(),
          category: body.querySelector('#itCat').value,
          mapCode: body.querySelector('#itMc').value.trim(),
          address: body.querySelector('#itAddr').value.trim(),
          parking: body.querySelector('#itPark').value.trim(),
          notes: body.querySelector('#itNotes').value.trim(),
          tags,
          updatedAt: nowIso()
        };

        if (existing) {
          Object.assign(existing, payload);
        } else {
          state.itinerary.push({
            id: generateId('itin'),
            ...payload,
            visited: false,
            deleted: false
          });
        }
        ui.selectedDay = payload.day;
        commitState(true);
        closeModal();
        showToast(existing ? '✅ 行程已更新' : '✅ 已新增行程');
      });
    }
  );
}

function openCarRentalModal() {
  const c = state.tripInfo.carRental;
  openModal(
    '🚗 編輯租車自駕資訊卡',
    `
    <form id="carForm" style="display:flex;flex-direction:column;gap:11px;">
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">租車公司</label>
          <input type="text" class="form-control" id="crComp" value="${esc(c.company)}" />
        </div>
        <div class="form-group">
          <label class="form-label">預約編號</label>
          <input type="text" class="form-control" id="crRef" value="${esc(c.bookingRef)}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">預約車款</label>
        <input type="text" class="form-control" id="crModel" value="${esc(c.carModel)}" />
      </div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">取車門市</label>
          <input type="text" class="form-control" id="crPickB" value="${esc(c.pickupBranch)}" />
        </div>
        <div class="form-group">
          <label class="form-label">取車時間</label>
          <input type="text" class="form-control" id="crPickT" value="${esc(c.pickupTime)}" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">還車門市</label>
          <input type="text" class="form-control" id="crRetB" value="${esc(c.returnBranch)}" />
        </div>
        <div class="form-group">
          <label class="form-label">還車時間</label>
          <input type="text" class="form-control" id="crRetT" value="${esc(c.returnTime)}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">租車免費取消截止日（將同步至主頁提醒與 Google 日曆）</label>
        <input type="date" class="form-control" id="crCancel" value="${esc(c.freeCancelDate || '')}" />
      </div>
      <div class="form-group">
        <label class="form-label">油種提醒</label>
        <input type="text" class="form-control" id="crFuel" value="${esc(c.fuelType)}" />
      </div>
      <div class="form-group">
        <label class="form-label">ETC / CEP / 過路費備忘</label>
        <textarea class="form-control" id="crEtc">${esc(c.etcNote)}</textarea>
      </div>
      <label class="checkbox-pill">
        <input type="checkbox" id="crSeatOk" ${c.childSeatConfirmed ? 'checked' : ''} />
        <span>✅ 已確認預約兒童汽座／增高墊</span>
      </label>
      <div class="form-group">
        <label class="form-label">汽座備註</label>
        <input type="text" class="form-control" id="crSeatNote" value="${esc(c.childSeatDetail)}" />
      </div>
      <div class="form-group">
        <label class="form-label">緊急道路救援電話</label>
        <input type="text" class="form-control" id="crPhone" value="${esc(c.emergencyPhone)}" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">💾 儲存租車資訊</button>
      <button type="button" class="btn btn-outline btn-block" id="modalClearCarBtn" style="color:var(--alert-deep);border-color:rgba(217,107,107,0.45);">🗑️ 清除租車資料與日曆提醒</button>
    </form>
  `,
    (body) => {
      body.querySelector('#modalClearCarBtn')?.addEventListener('click', () => {
        if (confirm('確定要清除目前租車預約與對應的 Google 日曆提醒嗎？')) {
          closeModal();
          clearCarRentalRecord();
        }
      });

      body.querySelector('#carForm').addEventListener('submit', (e) => {
        e.preventDefault();
        Object.assign(c, {
          company: body.querySelector('#crComp').value.trim(),
          bookingRef: body.querySelector('#crRef').value.trim(),
          carModel: body.querySelector('#crModel').value.trim(),
          pickupBranch: body.querySelector('#crPickB').value.trim(),
          pickupTime: body.querySelector('#crPickT').value.trim(),
          returnBranch: body.querySelector('#crRetB').value.trim(),
          returnTime: body.querySelector('#crRetT').value.trim(),
          freeCancelDate: body.querySelector('#crCancel').value,
          fuelType: body.querySelector('#crFuel').value.trim(),
          etcNote: body.querySelector('#crEtc').value.trim(),
          childSeatConfirmed: body.querySelector('#crSeatOk').checked,
          childSeatDetail: body.querySelector('#crSeatNote').value.trim(),
          emergencyPhone: body.querySelector('#crPhone').value.trim(),
          updatedAt: nowIso()
        });
        commitState(true);
        closeModal();
        showToast('✅ 租車資訊已更新');
        if (state.integrations?.calendarUrl) {
          triggerCalendarSync({ entityType: 'carRental', entityId: 'car', userTriggered: false });
        }
      });
    }
  );
}

function openMapPinModal(existing, presetLatLng = null) {
  const p = existing || {
    name: '',
    category: 'wishlist',
    lat: presetLatLng ? presetLatLng.lat : 35.4982,
    lng: presetLatLng ? presetLatLng.lng : 138.7686,
    mapCode: '',
    address: '',
    notes: '',
    sos: {
      hasNursingRoom: false,
      hasHotWater70: false,
      hasDiaperTable: false,
      dadCanEnter: true,
      hasCleanToilet: true,
      floorNote: '',
      testedNote: ''
    }
  };

  openModal(
    existing ? '✏️ 編輯地圖地標' : '📌 新增地圖釘選（我想去的點）',
    `
    <form id="pinForm" style="display:flex;flex-direction:column;gap:11px;">
      <div class="form-group">
        <label class="form-label">地標名稱</label>
        <input type="text" class="form-control" id="pName" value="${esc(p.name)}" placeholder="例如：山中湖咖啡廳 / 親子公園" required />
      </div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">分類</label>
          <select class="form-control" id="pCat">
            ${MAP_CATEGORIES.filter((c) => c.key !== 'all')
              .map((c) => `<option value="${c.key}" ${p.category === c.key ? 'selected' : ''}>${c.icon} ${c.label}</option>`)
              .join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">MapCode</label>
          <input type="text" class="form-control" id="pMc" value="${esc(p.mapCode || '')}" />
        </div>
      </div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">緯度 (Lat)</label>
          <input type="number" step="0.00001" class="form-control" id="pLat" value="${p.lat}" required />
        </div>
        <div class="form-group">
          <label class="form-label">經度 (Lng)</label>
          <input type="number" step="0.00001" class="form-control" id="pLng" value="${p.lng}" required />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">地點筆記</label>
        <textarea class="form-control" id="pNotes">${esc(p.notes || '')}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label">🆘 SOS 育嬰室／熱水／廁所設施標記</label>
        <div class="checkbox-grid">
          <label class="checkbox-pill"><input type="checkbox" id="pNurse" ${p.sos?.hasNursingRoom ? 'checked' : ''} /><span>🤱 育嬰室</span></label>
          <label class="checkbox-pill"><input type="checkbox" id="pHot" ${p.sos?.hasHotWater70 ? 'checked' : ''} /><span>🍼 70°C 調乳熱水</span></label>
          <label class="checkbox-pill"><input type="checkbox" id="pDiaper" ${p.sos?.hasDiaperTable ? 'checked' : ''} /><span>👶 尿布台</span></label>
          <label class="checkbox-pill"><input type="checkbox" id="pDad" ${p.sos?.dadCanEnter ? 'checked' : ''} /><span>👨 爸爸可進入</span></label>
          <label class="checkbox-pill"><input type="checkbox" id="pToilet" ${p.sos?.hasCleanToilet ? 'checked' : ''} /><span>🚻 乾淨廁所</span></label>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">精確樓層位置（SOS 卡片顯示）</label>
        <input type="text" class="form-control" id="pFloor" value="${esc(p.sos?.floorNote || '')}" placeholder="例如：2F 美食街電梯旁" />
      </div>
      <div class="form-group">
        <label class="form-label">親子設施實測備註</label>
        <input type="text" class="form-control" id="pTested" value="${esc(p.sos?.testedNote || '')}" placeholder="例如：有微波爐、推車可直接推入" />
      </div>
      <button type="submit" class="btn btn-primary btn-block">💾 儲存地標</button>
    </form>
  `,
    (body) => {
      body.querySelector('#pinForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const payload = {
          name: body.querySelector('#pName').value.trim(),
          category: body.querySelector('#pCat').value,
          mapCode: body.querySelector('#pMc').value.trim(),
          lat: parseFloat(body.querySelector('#pLat').value),
          lng: parseFloat(body.querySelector('#pLng').value),
          notes: body.querySelector('#pNotes').value.trim(),
          sos: {
            hasNursingRoom: body.querySelector('#pNurse').checked,
            hasHotWater70: body.querySelector('#pHot').checked,
            hasDiaperTable: body.querySelector('#pDiaper').checked,
            dadCanEnter: body.querySelector('#pDad').checked,
            hasCleanToilet: body.querySelector('#pToilet').checked,
            floorNote: body.querySelector('#pFloor').value.trim(),
            testedNote: body.querySelector('#pTested').value.trim()
          },
          updatedAt: nowIso()
        };

        if (existing) {
          Object.assign(existing, payload);
          ui.selectedPinId = existing.id;
        } else {
          const newPin = { id: generateId('pin'), address: '', ...payload, deleted: false };
          state.mapPins.unshift(newPin);
          ui.selectedPinId = newPin.id;
        }
        commitState(true);
        syncMapMarkers(true);
        closeModal();
        showToast(existing ? '✅ 地標已更新' : '📌 已釘選新地標至地圖！');
      });
    }
  );
}

function openFlightsModal() {
  const out = state.tripInfo.flights.outbound;
  const ret = state.tripInfo.flights.return;
  openModal(
    '✈️ 編輯去回程已訂航班',
    `
    <form id="flightsForm" style="display:flex;flex-direction:column;gap:12px;">
      <div style="font-weight:900;color:var(--coral-deep);">去程航班</div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">航班編號</label><input class="form-control" id="foNo" value="${esc(out.flightNo)}" /></div>
        <div class="form-group"><label class="form-label">航空公司</label><input class="form-control" id="foAir" value="${esc(out.airline)}" /></div>
        <div class="form-group"><label class="form-label">出發日期</label><input type="date" class="form-control" id="foDate" value="${esc(out.date)}" /></div>
        <div class="form-group"><label class="form-label">航廈</label><input class="form-control" id="foTerm" value="${esc(out.terminal)}" /></div>
        <div class="form-group"><label class="form-label">起飛時間</label><input type="time" class="form-control" id="foDepT" value="${esc(out.departTime)}" /></div>
        <div class="form-group"><label class="form-label">抵達時間</label><input type="time" class="form-control" id="foArrT" value="${esc(out.arriveTime)}" /></div>
        <div class="form-group"><label class="form-label">出發機場</label><input class="form-control" id="foDepA" value="${esc(out.departAirport)}" /></div>
        <div class="form-group"><label class="form-label">抵達機場</label><input class="form-control" id="foArrA" value="${esc(out.arriveAirport)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">報到開櫃＆育嬰室備忘</label><input class="form-control" id="foCheck" value="${esc(out.checkinNote)}" /></div>
      <div class="form-group"><label class="form-label">行李額度</label><input class="form-control" id="foBag" value="${esc(out.baggageAllowance)}" /></div>
      <div class="form-group"><label class="form-label">嬰兒推車機邊託運備註</label><input class="form-control" id="foStr" value="${esc(out.strollerNote)}" /></div>

      <hr style="border:none;border-top:1px dashed var(--border-strong);width:100%;" />
      <div style="font-weight:900;color:var(--sage-deep);">回程航班</div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">航班編號</label><input class="form-control" id="frNo" value="${esc(ret.flightNo)}" /></div>
        <div class="form-group"><label class="form-label">航空公司</label><input class="form-control" id="frAir" value="${esc(ret.airline)}" /></div>
        <div class="form-group"><label class="form-label">回程日期</label><input type="date" class="form-control" id="frDate" value="${esc(ret.date)}" /></div>
        <div class="form-group"><label class="form-label">航廈</label><input class="form-control" id="frTerm" value="${esc(ret.terminal)}" /></div>
        <div class="form-group"><label class="form-label">起飛時間</label><input type="time" class="form-control" id="frDepT" value="${esc(ret.departTime)}" /></div>
        <div class="form-group"><label class="form-label">抵達時間</label><input type="time" class="form-control" id="frArrT" value="${esc(ret.arriveTime)}" /></div>
        <div class="form-group"><label class="form-label">出發機場</label><input class="form-control" id="frDepA" value="${esc(ret.departAirport)}" /></div>
        <div class="form-group"><label class="form-label">抵達機場</label><input class="form-control" id="frArrA" value="${esc(ret.arriveAirport)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">報到開櫃＆育嬰室備忘</label><input class="form-control" id="frCheck" value="${esc(ret.checkinNote)}" /></div>
      <div class="form-group"><label class="form-label">行李額度</label><input class="form-control" id="frBag" value="${esc(ret.baggageAllowance)}" /></div>
      <div class="form-group"><label class="form-label">嬰兒推車備註</label><input class="form-control" id="frStr" value="${esc(ret.strollerNote)}" /></div>

      <button type="submit" class="btn btn-primary btn-block">💾 儲存去回程航班</button>
    </form>
  `,
    (body) => {
      body.querySelector('#flightsForm').addEventListener('submit', (e) => {
        e.preventDefault();
        Object.assign(out, {
          flightNo: body.querySelector('#foNo').value.trim(),
          airline: body.querySelector('#foAir').value.trim(),
          date: body.querySelector('#foDate').value,
          terminal: body.querySelector('#foTerm').value.trim(),
          departTime: body.querySelector('#foDepT').value,
          arriveTime: body.querySelector('#foArrT').value,
          departAirport: body.querySelector('#foDepA').value.trim(),
          arriveAirport: body.querySelector('#foArrA').value.trim(),
          checkinNote: body.querySelector('#foCheck').value.trim(),
          baggageAllowance: body.querySelector('#foBag').value.trim(),
          strollerNote: body.querySelector('#foStr').value.trim()
        });
        Object.assign(ret, {
          flightNo: body.querySelector('#frNo').value.trim(),
          airline: body.querySelector('#frAir').value.trim(),
          date: body.querySelector('#frDate').value,
          terminal: body.querySelector('#frTerm').value.trim(),
          departTime: body.querySelector('#frDepT').value,
          arriveTime: body.querySelector('#frArrT').value,
          departAirport: body.querySelector('#frDepA').value.trim(),
          arriveAirport: body.querySelector('#frArrA').value.trim(),
          checkinNote: body.querySelector('#frCheck').value.trim(),
          baggageAllowance: body.querySelector('#frBag').value.trim(),
          strollerNote: body.querySelector('#frStr').value.trim()
        });
        state.tripInfo.flights.updatedAt = nowIso();
        commitState(true);
        closeModal();
        showToast('✅ 已更新去回程航班資訊');
      });
    }
  );
}

function openJapanCharterModal() {
  const jc = state.tripInfo.japanCharter || {};
  openModal(
    '🚐 編輯日本送機包車（橫濱 → 成田）',
    `
    <form id="japanCharterForm" style="display:flex;flex-direction:column;gap:11px;">
      <label class="toggle-switch">
        <input type="checkbox" id="jcBooked" ${jc.booked ? 'checked' : ''} />
        <span>已完成日本包車預訂</span>
      </label>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">送機日期</label><input type="date" class="form-control" id="jcDate" value="${esc(jc.date || '2027-03-27')}" /></div>
        <div class="form-group"><label class="form-label">飯店上車時間</label><input class="form-control" id="jcTime" value="${esc(jc.pickupTime || '09:30')}" /></div>
        <div class="form-group"><label class="form-label">建議預訂截止日</label><input type="date" class="form-control" id="jcDeadline" value="${esc(jc.deadlineDate || '2027-02-10')}" /></div>
        <div class="form-group"><label class="form-label">預估車程</label><input class="form-control" id="jcDuration" value="${esc(jc.duration || '')}" /></div>
      </div>
      <div class="form-group"><label class="form-label">上車地點</label><input class="form-control" id="jcPickup" value="${esc(jc.pickupLocation || '')}" /></div>
      <div class="form-group"><label class="form-label">下車機場</label><input class="form-control" id="jcDropoff" value="${esc(jc.dropoffLocation || '')}" /></div>
      <div class="form-group"><label class="form-label">預算行情</label><input class="form-control" id="jcCost" value="${esc(jc.estimatedCost || '')}" /></div>
      <div class="form-group"><label class="form-label">車型與兒童座椅備註</label><input class="form-control" id="jcVehicle" value="${esc(jc.vehicleNote || '')}" /></div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">司機姓名</label><input class="form-control" id="jcDriver" value="${esc(jc.driverName || '')}" /></div>
        <div class="form-group"><label class="form-label">司機電話 / LINE</label><input class="form-control" id="jcPhone" value="${esc(jc.driverPhone || '')}" /></div>
      </div>
      <div class="form-group"><label class="form-label">車牌號碼</label><input class="form-control" id="jcPlate" value="${esc(jc.plateNo || '')}" /></div>
      <button type="submit" class="btn btn-primary btn-block">💾 儲存日本包車資料</button>
    </form>
  `,
    (body) => {
      body.querySelector('#japanCharterForm').addEventListener('submit', (e) => {
        e.preventDefault();
        state.tripInfo.japanCharter = {
          ...(state.tripInfo.japanCharter || {}),
          booked: body.querySelector('#jcBooked').checked,
          date: body.querySelector('#jcDate').value,
          pickupTime: body.querySelector('#jcTime').value.trim(),
          deadlineDate: body.querySelector('#jcDeadline').value,
          duration: body.querySelector('#jcDuration').value.trim(),
          pickupLocation: body.querySelector('#jcPickup').value.trim(),
          dropoffLocation: body.querySelector('#jcDropoff').value.trim(),
          estimatedCost: body.querySelector('#jcCost').value.trim(),
          vehicleNote: body.querySelector('#jcVehicle').value.trim(),
          driverName: body.querySelector('#jcDriver').value.trim(),
          driverPhone: body.querySelector('#jcPhone').value.trim(),
          plateNo: body.querySelector('#jcPlate').value.trim(),
          updatedAt: nowIso()
        };
        commitState(true);
        closeModal();
        showToast('🚐 已儲存橫濱→成田包車送機資料');
      });
    }
  );
}

function openTransferModal(legKey) {
  const data = state.tripInfo.airportTransfer[legKey];
  const label = legKey === 'outbound' ? '去程（家→機場）' : '回程（機場→家）';
  openModal(
    `🚗 編輯${label}機場接送`,
    `
    <form id="transferForm" style="display:flex;flex-direction:column;gap:11px;">
      <label class="toggle-switch">
        <input type="checkbox" id="tfBooked" ${data.booked ? 'checked' : ''} />
        <span>已完成預約</span>
      </label>
      <div class="form-group">
        <label class="form-label">預約管道（信用卡免費接送／自費包車）</label>
        <input class="form-control" id="tfChan" value="${esc(data.channel)}" />
      </div>
      <div class="form-row-2">
        <div class="form-group">
          <label class="form-label">預約截止日</label>
          <input type="date" class="form-control" id="tfDead" value="${esc(data.deadlineDate)}" />
        </div>
        <div class="form-group">
          <label class="form-label">上車時間</label>
          <input type="time" class="form-control" id="tfTime" value="${esc(data.pickupTime)}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">上車地點</label>
        <input class="form-control" id="tfLoc" value="${esc(data.pickupLocation)}" />
      </div>
      <label class="checkbox-pill">
        <input type="checkbox" id="tfSeat" ${data.carSeatConfirmed ? 'checked' : ''} />
        <span>✅ 已確認兒童汽座／增高墊需求</span>
      </label>
      <div class="form-group">
        <label class="form-label">汽座備註</label>
        <input class="form-control" id="tfSeatNote" value="${esc(data.carSeatNote)}" />
      </div>
      <div class="form-group">
        <label class="form-label">行李箱與推車件數</label>
        <input class="form-control" id="tfLug" value="${esc(data.luggageCount)}" />
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">司機姓名</label><input class="form-control" id="tfDName" value="${esc(data.driverName)}" /></div>
        <div class="form-group"><label class="form-label">司機電話</label><input class="form-control" id="tfDPhone" value="${esc(data.driverPhone)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">車牌號碼</label><input class="form-control" id="tfPlate" value="${esc(data.plateNo)}" /></div>
      <button type="submit" class="btn btn-primary btn-block">💾 儲存機場接送</button>
    </form>
  `,
    (body) => {
      body.querySelector('#transferForm').addEventListener('submit', (e) => {
        e.preventDefault();
        Object.assign(data, {
          booked: body.querySelector('#tfBooked').checked,
          channel: body.querySelector('#tfChan').value.trim(),
          deadlineDate: body.querySelector('#tfDead').value,
          pickupTime: body.querySelector('#tfTime').value,
          pickupLocation: body.querySelector('#tfLoc').value.trim(),
          carSeatConfirmed: body.querySelector('#tfSeat').checked,
          carSeatNote: body.querySelector('#tfSeatNote').value.trim(),
          luggageCount: body.querySelector('#tfLug').value.trim(),
          driverName: body.querySelector('#tfDName').value.trim(),
          driverPhone: body.querySelector('#tfDPhone').value.trim(),
          plateNo: body.querySelector('#tfPlate').value.trim()
        });
        state.tripInfo.airportTransfer.updatedAt = nowIso();
        commitState(true);
        closeModal();
        showToast('✅ 已更新機場接送資料');
        if (state.integrations?.calendarUrl) {
          triggerCalendarSync({ entityType: 'transfer', entityId: legKey, userTriggered: false });
        }
      });
    }
  );
}

function openHotelModal(existing) {
  const h = existing || {
    name: '',
    jpName: '',
    nights: '',
    bookingRef: '',
    checkIn: '',
    checkOut: '',
    freeCancelDate: '',
    address: '',
    phone: '',
    mapCode: '',
    wifiSsid: '',
    wifiPass: '',
    facilities: { pool: false, onsen: true, laundry: false, babyCrib: false, bedGuard: false, babyTub: false, sterilizer: false, kettleMicrowave: true },
    nearby5min: { convenience: '', supermarket: '', parking: '', pediatric: '' }
  };

  openModal(
    existing ? '✏️ 編輯住宿飯店' : '🏨 新增住宿飯店',
    `
    <form id="hotelForm" style="display:flex;flex-direction:column;gap:11px;">
      <div class="form-group"><label class="form-label">飯店中文／常用名稱</label><input class="form-control" id="hName" value="${esc(h.name)}" required /></div>
      <div class="form-group"><label class="form-label">飯店日文名稱（司機大字卡用）</label><input class="form-control" id="hJp" value="${esc(h.jpName)}" /></div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">入住晚數標籤</label><input class="form-control" id="hNights" value="${esc(h.nights)}" placeholder="Day 1 – Day 3（2 晚）" /></div>
        <div class="form-group"><label class="form-label">訂房編號</label><input class="form-control" id="hRef" value="${esc(h.bookingRef)}" /></div>
        <div class="form-group"><label class="form-label">入住時間</label><input class="form-control" id="hIn" value="${esc(h.checkIn)}" /></div>
        <div class="form-group"><label class="form-label">退房時間</label><input class="form-control" id="hOut" value="${esc(h.checkOut)}" /></div>
        <div class="form-group"><label class="form-label">免費取消截止日</label><input type="date" class="form-control" id="hCancel" value="${esc(h.freeCancelDate)}" /></div>
        <div class="form-group"><label class="form-label">MapCode</label><input class="form-control" id="hMc" value="${esc(h.mapCode)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">飯店地址</label><input class="form-control" id="hAddr" value="${esc(h.address)}" /></div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">飯店電話</label><input class="form-control" id="hPhone" value="${esc(h.phone)}" /></div>
        <div class="form-group"><label class="form-label">Wi-Fi 名稱</label><input class="form-control" id="hWifiS" value="${esc(h.wifiSsid)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">Wi-Fi 密碼</label><input class="form-control" id="hWifiP" value="${esc(h.wifiPass)}" /></div>
      <div class="form-group"><label class="form-label">周邊 24H 便利商店</label><input class="form-control" id="hConv" value="${esc(h.nearby5min?.convenience || '')}" /></div>
      <div class="form-group"><label class="form-label">周邊超市／藥妝</label><input class="form-control" id="hSup" value="${esc(h.nearby5min?.supermarket || '')}" /></div>
      <div class="form-group"><label class="form-label">停車場資訊</label><input class="form-control" id="hPark" value="${esc(h.nearby5min?.parking || '')}" /></div>
      <div class="form-group"><label class="form-label">夜間小兒科急診備忘</label><input class="form-control" id="hPed" value="${esc(h.nearby5min?.pediatric || '')}" /></div>
      <button type="submit" class="btn btn-primary btn-block">💾 儲存住宿</button>
      ${existing ? `<button type="button" class="btn btn-outline btn-block" id="modalDelHotelBtn" style="color:var(--alert-deep);border-color:rgba(217,107,107,0.45);">🗑️ 刪除此筆住宿與日曆提醒</button>` : ''}
    </form>
  `,
    (body) => {
      body.querySelector('#modalDelHotelBtn')?.addEventListener('click', () => {
        if (existing && confirm(`確定要刪除住宿「${existing.name}」並同步移除日曆提醒嗎？`)) {
          closeModal();
          deleteHotelById(existing.id);
        }
      });

      body.querySelector('#hotelForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const payload = {
          name: body.querySelector('#hName').value.trim(),
          jpName: body.querySelector('#hJp').value.trim(),
          nights: body.querySelector('#hNights').value.trim(),
          bookingRef: body.querySelector('#hRef').value.trim(),
          checkIn: body.querySelector('#hIn').value.trim(),
          checkOut: body.querySelector('#hOut').value.trim(),
          freeCancelDate: body.querySelector('#hCancel').value,
          mapCode: body.querySelector('#hMc').value.trim(),
          address: body.querySelector('#hAddr').value.trim(),
          phone: body.querySelector('#hPhone').value.trim(),
          wifiSsid: body.querySelector('#hWifiS').value.trim(),
          wifiPass: body.querySelector('#hWifiP').value.trim(),
          nearby5min: {
            convenience: body.querySelector('#hConv').value.trim(),
            supermarket: body.querySelector('#hSup').value.trim(),
            parking: body.querySelector('#hPark').value.trim(),
            pediatric: body.querySelector('#hPed').value.trim()
          },
          updatedAt: nowIso()
        };
        let savedHotelId = '';
        if (existing) {
          Object.assign(existing, payload);
          savedHotelId = existing.id;
        } else {
          const newHotel = {
            id: generateId('hotel'),
            ...payload,
            facilities: h.facilities,
            calendarEvents: {},
            deleted: false
          };
          state.accommodation.push(newHotel);
          savedHotelId = newHotel.id;
        }
        commitState(true);
        closeModal();
        showToast(existing ? '✅ 住宿資料已更新' : '🏨 已新增住宿');
        if (state.integrations?.calendarUrl && savedHotelId) {
          triggerCalendarSync({ entityType: 'hotel', entityId: savedHotelId, userTriggered: false });
        }
      });
    }
  );
}

function openShopItemModal(existing) {
  const it = existing || { name: '', category: '寶寶補給', qty: 1, priceJpy: 1000, note: '' };
  openModal(
    existing ? '✏️ 編輯採買項目' : '🧸 新增母嬰採買項目',
    `
    <form id="buyForm" style="display:flex;flex-direction:column;gap:11px;">
      <div class="form-group"><label class="form-label">商品名稱</label><input class="form-control" id="bName" value="${esc(it.name)}" required /></div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">分類</label><input class="form-control" id="bCat" value="${esc(it.category)}" /></div>
        <div class="form-group"><label class="form-label">數量</label><input type="number" min="1" class="form-control" id="bQty" value="${Number(it.qty) || 1}" /></div>
      </div>
      <div class="form-group"><label class="form-label">預估單價（日幣 JPY）</label><input type="number" min="0" class="form-control" id="bJpy" value="${Number(it.priceJpy) || 0}" /></div>
      <div class="form-group"><label class="form-label">備註（哪間店買／尺寸）</label><input class="form-control" id="bNote" value="${esc(it.note || '')}" /></div>
      <button type="submit" class="btn btn-primary btn-block">💾 儲存採買項目</button>
    </form>
  `,
    (body) => {
      body.querySelector('#buyForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const payload = {
          name: body.querySelector('#bName').value.trim(),
          category: body.querySelector('#bCat').value.trim() || '採買',
          qty: Number(body.querySelector('#bQty').value) || 1,
          priceJpy: Number(body.querySelector('#bJpy').value) || 0,
          note: body.querySelector('#bNote').value.trim(),
          updatedAt: nowIso()
        };
        if (existing) Object.assign(existing, payload);
        else state.shoppingList.unshift({ id: generateId('buy'), ...payload, bought: false, deleted: false });
        commitState(true);
        closeModal();
      });
    }
  );
}

function openRestaurantModal(existing) {
  const r = existing || { name: '', area: '河口湖', tags: ['兒童餐椅', '附設停車場'], mustOrder: '', queueTip: '', mapCode: '', address: '' };
  openModal(
    existing ? '✏️ 編輯親子餐廳' : '🍽️ 新增親子友善餐廳',
    `
    <form id="restForm" style="display:flex;flex-direction:column;gap:11px;">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">餐廳名稱</label><input class="form-control" id="rName" value="${esc(r.name)}" required /></div>
        <div class="form-group"><label class="form-label">區域</label><input class="form-control" id="rArea" value="${esc(r.area)}" /></div>
      </div>
      <div class="form-group">
        <label class="form-label">親子友善標籤</label>
        <div class="checkbox-grid">
          ${RESTAURANT_TAGS.map(
            (t) => `<label class="checkbox-pill"><input type="checkbox" name="rTag" value="${esc(t)}" ${(r.tags || []).includes(t) ? 'checked' : ''} /><span>${esc(t)}</span></label>`
          ).join('')}
        </div>
      </div>
      <div class="form-group"><label class="form-label">推薦必點</label><input class="form-control" id="rMust" value="${esc(r.mustOrder)}" /></div>
      <div class="form-group"><label class="form-label">避開排隊小撇步</label><input class="form-control" id="rTip" value="${esc(r.queueTip)}" /></div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">MapCode</label><input class="form-control" id="rMc" value="${esc(r.mapCode)}" /></div>
        <div class="form-group"><label class="form-label">地址</label><input class="form-control" id="rAddr" value="${esc(r.address)}" /></div>
      </div>
      <button type="submit" class="btn btn-primary btn-block">💾 儲存餐廳</button>
    </form>
  `,
    (body) => {
      body.querySelector('#restForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const tags = Array.from(body.querySelectorAll('input[name="rTag"]:checked')).map((el) => el.value);
        const payload = {
          name: body.querySelector('#rName').value.trim(),
          area: body.querySelector('#rArea').value.trim(),
          tags,
          mustOrder: body.querySelector('#rMust').value.trim(),
          queueTip: body.querySelector('#rTip').value.trim(),
          mapCode: body.querySelector('#rMc').value.trim(),
          address: body.querySelector('#rAddr').value.trim(),
          updatedAt: nowIso()
        };
        if (existing) Object.assign(existing, payload);
        else state.restaurants.unshift({ id: generateId('rest'), ...payload, favorite: false, deleted: false });
        commitState(true);
        closeModal();
      });
    }
  );
}

function openShopPlaceModal() {
  openModal(
    '🛍️ 新增百貨／Outlet／母嬰用品店',
    `
    <form id="spForm" style="display:flex;flex-direction:column;gap:10px;">
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">商場名稱</label><input class="form-control" id="spName" required /></div>
        <div class="form-group"><label class="form-label">類型</label><input class="form-control" id="spType" value="母嬰用品店" /></div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">區域</label><input class="form-control" id="spArea" value="河口湖" /></div>
        <div class="form-group"><label class="form-label">MapCode</label><input class="form-control" id="spMc" /></div>
      </div>
      <div class="form-group"><label class="form-label">育嬰室等級</label><input class="form-control" id="spNurse" placeholder="★★★★☆" /></div>
      <div class="form-group"><label class="form-label">調乳熱水設備</label><input class="form-control" id="spHot" placeholder="70°C 調乳熱水機" /></div>
      <div class="form-group"><label class="form-label">推車租借</label><input class="form-control" id="spStr" placeholder="免費租借" /></div>
      <div class="form-group"><label class="form-label">退稅規則</label><input class="form-control" id="spTax" placeholder="滿 ¥5,000 免稅" /></div>
      <div class="form-group"><label class="form-label">停車折抵規則</label><input class="form-control" id="spPark" placeholder="免費平面停車" /></div>
      <button type="submit" class="btn btn-primary btn-block">💾 新增商場</button>
    </form>
  `,
    (body) => {
      body.querySelector('#spForm').addEventListener('submit', (e) => {
        e.preventDefault();
        state.shoppingPlaces.unshift({
          id: generateId('shop_place'),
          name: body.querySelector('#spName').value.trim(),
          type: body.querySelector('#spType').value.trim(),
          area: body.querySelector('#spArea').value.trim(),
          mapCode: body.querySelector('#spMc').value.trim(),
          nursingGrade: body.querySelector('#spNurse').value.trim(),
          hotWater: body.querySelector('#spHot').value.trim(),
          strollerRental: body.querySelector('#spStr').value.trim(),
          taxFree: body.querySelector('#spTax').value.trim(),
          parkingRule: body.querySelector('#spPark').value.trim(),
          address: '',
          updatedAt: nowIso(),
          deleted: false
        });
        commitState(true);
        closeModal();
      });
    }
  );
}

/* ==========================================================================
   Settings, Firebase Sync & JSON Backup Modal
   ========================================================================== */
/* ==========================================================================
   ✨ AI 智慧行程評估與加入 Modal（Gemini API＋Google Search 聯網查核）
   ========================================================================== */
function openAiPlannerModal({
  targetMode = 'itinerary',
  defaultDay = ui.selectedDay || 1,
  defaultBranchId = '',
  defaultPlanId = ''
} = {}) {
  const totalDays = getTripTotalDays();
  const activeBranches = (state.routePlanner?.branches || [])
    .filter((b) => !b.deleted && Array.isArray(b.plans) && b.plans.length > 0)
    .sort((a, b) => (Number(a.afterDay) || 0) - (Number(b.afterDay) || 0));

  let mode = targetMode === 'planner' && activeBranches.length > 0 ? 'planner' : 'itinerary';
  let selectedDay = Math.min(Math.max(1, Number(defaultDay) || 1), Math.max(totalDays, 1));
  let selectedBranchId =
    activeBranches.find((b) => b.id === defaultBranchId)?.id || activeBranches[0]?.id || '';
  const initialBr = activeBranches.find((b) => b.id === selectedBranchId) || null;
  let selectedPlanId =
    initialBr?.plans?.find((p) => p.id === defaultPlanId)?.id ||
    initialBr?.selectedPlanId ||
    initialBr?.plans?.[0]?.id ||
    '';

  const uploadedImages = [];
  let evalResult = null;
  let isLoading = false;

  const hasApiKey = Boolean((state.integrations?.geminiApiKey || '').trim());
  const currentModel = (state.integrations?.geminiModel || '').trim() || DEFAULT_GEMINI_MODEL;

  const buildDayOptionsHtml = (selDay) =>
    Array.from({ length: Math.max(totalDays, selDay) }, (_, i) => i + 1)
      .map((d) => {
        const meta = getDayMeta(d);
        return `<option value="${d}" ${d === selDay ? 'selected' : ''}>${esc(meta.fullLabel)}</option>`;
      })
      .join('');

  const getContextExistingItems = () => {
    if (mode === 'planner') {
      const br = activeBranches.find((b) => b.id === selectedBranchId);
      const pl = br?.plans?.find((p) => p.id === selectedPlanId);
      if (pl && Array.isArray(pl.items)) {
        return pl.items
          .filter((it) => Number(it.day) === Number(selectedDay))
          .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      }
      return [];
    }
    return (state.itinerary || [])
      .filter((i) => !i.deleted && Number(i.day) === Number(selectedDay))
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  };

  openModal(
    '✨ AI 智慧行程評估與加入',
    `
    <div id="aiModalRoot" style="display:flex;flex-direction:column;gap:12px;">
      ${
        !hasApiKey
          ? `
        <div class="ai-tip-banner is-ig" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span>🔑 尚未設定 Gemini API Key，請先至設定頁填入即可開始使用！</span>
          <button type="button" class="btn btn-xs btn-primary" id="aiGoSettingsBtn">⚙️ 前往設定</button>
        </div>
      `
          : `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--text-sub);background:var(--bg-page);padding:7px 11px;border-radius:12px;">
          <span>🤖 模型：<strong>${esc(currentModel)}</strong>（含 429/503 自動降級備援＋Google 聯網查營業時間）</span>
          <button type="button" class="btn btn-xs btn-ghost" id="aiGoSettingsBtn">⚙️ 切換模型</button>
        </div>
      `
      }

      <!-- Target Mode Switch -->
      <div class="ai-mode-switch">
        <button type="button" class="ai-mode-btn ${mode === 'itinerary' ? 'active' : ''}" data-ai-mode="itinerary">🗓️ 加入正式行程</button>
        <button type="button" class="ai-mode-btn ${mode === 'planner' ? 'active' : ''}" data-ai-mode="planner" ${activeBranches.length === 0 ? 'disabled style="opacity:0.45;"' : ''}>🌿 加入預排方案</button>
      </div>

      <!-- Target Selectors -->
      <div id="aiTargetSelectors" style="display:flex;flex-direction:column;gap:9px;"></div>

      <!-- Existing Day Stops Context Pill -->
      <div id="aiContextPill" style="font-size:12px;color:var(--sage-deep);background:var(--sage-soft);padding:7px 11px;border-radius:11px;font-weight:700;"></div>

      <!-- Input Fields -->
      <div class="form-group">
        <label class="form-label">想評估的景點／餐廳文字、關鍵字或貼文內容</label>
        <textarea class="form-control" id="aiInputText" placeholder="例如：想帶小朋友去「富士本栖湖渡假村」或「忍野八海」旁邊吃餺飥麵，貼上社群推薦文字、店名或直接 Ctrl+V 貼上截圖皆可..." style="min-height:82px;"></textarea>
      </div>

      <div class="form-group">
        <label class="form-label">參考網址（YouTube / Google Maps / 部落格 / IG，選填）</label>
        <input type="url" class="form-control" id="aiInputUrl" placeholder="https://www.youtube.com/watch?v=... 或部落格／地圖網址" />
      </div>

      <div id="aiUrlNoticeArea" style="display:flex;flex-direction:column;gap:6px;"></div>

      <!-- Multi-Screenshot Upload & Paste Zone -->
      <div class="form-group">
        <label class="form-label">上傳或貼上多張截圖（自動壓縮至最長邊 1280px・JPEG 0.8，選填）</label>
        <div class="ai-dropzone" id="aiImageDropzone">
          <div style="font-size:20px;">📸</div>
          <div style="font-size:12.8px;font-weight:800;color:var(--text-main);">點此選擇多張截圖、拖曳圖片至此，或直接貼上剪貼簿截圖</div>
          <div style="font-size:11.5px;color:var(--text-sub);margin-top:2px;">支援 IG 貼文截圖、Google Maps 截圖、日文菜單或旅遊筆記截圖</div>
          <input type="file" accept="image/*" multiple id="aiImageInput" class="hidden" />
        </div>
        <div class="ai-thumb-grid" id="aiThumbGrid"></div>
      </div>

      <button type="button" class="btn btn-ai-sparkle btn-block" id="aiRunEvalBtn">
        ✨ 聯網查詢營業時間並評估一家四口自駕行程
      </button>

      <div id="aiStatusArea"></div>
      <div id="aiResultsArea" style="display:flex;flex-direction:column;gap:11px;"></div>
    </div>
  `,
    (body) => {
      const targetWrap = body.querySelector('#aiTargetSelectors');
      const contextPill = body.querySelector('#aiContextPill');
      const textEl = body.querySelector('#aiInputText');
      const urlEl = body.querySelector('#aiInputUrl');
      const urlNoticeArea = body.querySelector('#aiUrlNoticeArea');
      const dropzone = body.querySelector('#aiImageDropzone');
      const fileInput = body.querySelector('#aiImageInput');
      const thumbGrid = body.querySelector('#aiThumbGrid');
      const runBtn = body.querySelector('#aiRunEvalBtn');
      const statusArea = body.querySelector('#aiStatusArea');
      const resultsArea = body.querySelector('#aiResultsArea');

      const updateContextPill = () => {
        const meta = getDayMeta(selectedDay);
        const items = getContextExistingItems();
        if (items.length === 0) {
          contextPill.textContent = `📅 目標日期：${meta.fullLabel}・目前尚無既有行程，AI 將主動建議最佳抵達時段。`;
        } else {
          const names = items.slice(0, 4).map((i) => `${i.time || ''} ${i.title}`).join(' → ');
          contextPill.textContent = `📅 目標日期：${meta.fullLabel}・將一併附上當天既有 ${items.length} 筆行程供順路度判斷（${names}${items.length > 4 ? '…' : ''}）`;
        }
      };

      const renderTargetSelectors = () => {
        if (mode === 'itinerary') {
          targetWrap.innerHTML = `
            <div class="form-group">
              <label class="form-label">選擇目標天數（自動帶出日期與星期幾，供查公休日）</label>
              <select class="form-control" id="aiTargetDaySel">${buildDayOptionsHtml(selectedDay)}</select>
            </div>
          `;
          targetWrap.querySelector('#aiTargetDaySel').addEventListener('change', (e) => {
            selectedDay = Number(e.target.value) || 1;
            updateContextPill();
            if (evalResult) renderResults();
          });
        } else {
          const curBr = activeBranches.find((b) => b.id === selectedBranchId) || activeBranches[0];
          if (curBr) {
            selectedBranchId = curBr.id;
            if (!curBr.plans.some((p) => p.id === selectedPlanId)) {
              selectedPlanId = curBr.selectedPlanId || curBr.plans[0]?.id || '';
            }
          }
          const planOptionsHtml = (curBr?.plans || [])
            .map(
              (p) =>
                `<option value="${esc(p.id)}" ${p.id === selectedPlanId ? 'selected' : ''}>${esc(p.code)}：${esc(p.title)}</option>`
            )
            .join('');

          targetWrap.innerHTML = `
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">選擇分支決策點</label>
                <select class="form-control" id="aiBranchSel">
                  ${activeBranches
                    .map(
                      (b) =>
                        `<option value="${esc(b.id)}" ${b.id === selectedBranchId ? 'selected' : ''}>Day ${b.afterDay} 後・${esc(b.decisionTitle)}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">選擇預排方案</label>
                <select class="form-control" id="aiPlanSel">${planOptionsHtml}</select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">目標天數（自動帶出日期與星期幾）</label>
              <select class="form-control" id="aiTargetDaySel">${buildDayOptionsHtml(selectedDay)}</select>
            </div>
          `;

          targetWrap.querySelector('#aiBranchSel').addEventListener('change', (e) => {
            selectedBranchId = e.target.value;
            const br = activeBranches.find((b) => b.id === selectedBranchId);
            selectedPlanId = br?.selectedPlanId || br?.plans?.[0]?.id || '';
            if (br?.targetDays?.[0]) selectedDay = Number(br.targetDays[0]);
            renderTargetSelectors();
            updateContextPill();
            if (evalResult) renderResults();
          });
          targetWrap.querySelector('#aiPlanSel').addEventListener('change', (e) => {
            selectedPlanId = e.target.value;
            updateContextPill();
            if (evalResult) renderResults();
          });
          targetWrap.querySelector('#aiTargetDaySel').addEventListener('change', (e) => {
            selectedDay = Number(e.target.value) || 1;
            updateContextPill();
            if (evalResult) renderResults();
          });
        }
        updateContextPill();
      };

      const updateUrlNotices = () => {
        const combined = `${textEl.value || ''}\n${urlEl.value || ''}`;
        const notices = [];
        if (containsInstagramUrl(combined)) {
          notices.push(
            `<div class="ai-tip-banner is-ig">📸 偵測到 <strong>Instagram</strong> 連結！因 IG 登入牆限制，建議直接截圖貼文／地圖資訊並從下方上傳或貼上截圖，AI 辨識會更完整準確喔！</div>`
          );
        }
        const yts = extractYouTubeUrls(combined);
        if (yts.length > 0) {
          notices.push(
            `<div class="ai-tip-banner is-yt">🎬 偵測到 ${yts.length} 個公開 <strong>YouTube</strong> 連結，將優先透過 Gemini 影片直讀解析（若受限自動降級 Google 搜尋）。</div>`
          );
        }
        urlNoticeArea.innerHTML = notices.join('');
      };

      const renderThumbs = () => {
        thumbGrid.innerHTML = uploadedImages
          .map(
            (img) => `
          <div class="ai-thumb-item">
            <img src="${img.dataUrl}" alt="${esc(img.name)}" />
            <span class="ai-thumb-size">${img.sizeKB}KB</span>
            <button type="button" class="ai-thumb-remove" data-rm-ai-img="${esc(img.id)}" aria-label="移除圖片">✕</button>
          </div>
        `
          )
          .join('');
        thumbGrid.querySelectorAll('[data-rm-ai-img]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = uploadedImages.findIndex((i) => i.id === btn.dataset.rmAiImg);
            if (idx >= 0) {
              uploadedImages.splice(idx, 1);
              renderThumbs();
            }
          });
        });
      };

      const addImageFiles = async (fileList) => {
        const files = Array.from(fileList || []).filter((f) => f && f.type && f.type.startsWith('image/'));
        if (files.length === 0) return;
        for (const f of files) {
          if (uploadedImages.length >= 6) {
            showToast('單次最多附加 6 張截圖');
            break;
          }
          try {
            const compressed = await compressImageFileToJpeg(f, 1280, 0.8);
            uploadedImages.push(compressed);
          } catch (err) {
            showToast(`⚠️ 圖片壓縮略過：${err.message}`);
          }
        }
        renderThumbs();
        showToast(`📸 已附加 ${uploadedImages.length} 張壓縮截圖`);
      };

      const renderResults = () => {
        if (!evalResult || !Array.isArray(evalResult.places)) {
          resultsArea.innerHTML = '';
          return;
        }
        const meta = getDayMeta(selectedDay);
        let targetBtnLabel = `正式行程 Day ${selectedDay}`;
        if (mode === 'planner') {
          const br = activeBranches.find((b) => b.id === selectedBranchId);
          const pl = br?.plans?.find((p) => p.id === selectedPlanId);
          targetBtnLabel = `預排 ${pl?.code || '方案'}（Day ${selectedDay}）`;
        }

        const lightLabel = {
          ok: '🟢 綠燈・適合前往',
          warn: '🟡 黃燈・建議留意',
          danger: '🔴 紅燈・高風險警告'
        };

        resultsArea.innerHTML = `
          ${
            evalResult.searchUsed === false
              ? `<div class="ai-tip-banner is-ig">ℹ️ 目前以免費版 AI 模式評估（未即時聯網），營業時間請點下方 Google Maps 按鈕再次確認</div>`
              : ''
          }
          <div class="card card-cream" style="padding:12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:5px;">
              <span class="badge badge-sage">✨ 評估完成・${esc(evalResult.modelUsed)}${evalResult.usedFallbackModel ? '（自動備援）' : ''}${evalResult.searchUsed === false ? '・免費純模型' : ''}</span>
              <span class="badge badge-coral">${esc(meta.fullLabel)}</span>
            </div>
            <div style="font-size:13px;font-weight:700;color:var(--text-main);">${esc(evalResult.overallSummary)}</div>
            ${
              evalResult.youtubeDegraded
                ? `<div style="font-size:11.5px;color:var(--text-sub);margin-top:4px;">ℹ️ YouTube 影片已自動降級以文字資訊評估重點地點。</div>`
                : ''
            }
          </div>

          ${evalResult.places
            .map((p, idx) => {
              const checkedAttr = p.status === 'danger' ? '' : 'checked';
              return `
            <article class="ai-place-card status-${p.status}" data-ai-card-idx="${idx}">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                <label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;flex:1;min-width:0;">
                  <input type="checkbox" class="ai-place-chk" data-place-idx="${idx}" ${checkedAttr} style="width:18px;height:18px;margin-top:2px;accent-color:var(--coral);flex-shrink:0;" />
                  <div style="min-width:0;">
                    <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-bottom:3px;">
                      <span class="ai-light-pill status-${p.status}">${lightLabel[p.status] || lightLabel.warn}</span>
                      <span class="badge badge-cream">${esc(p.category)}</span>
                      <span class="badge badge-cream">⏳ ${esc(p.stayDuration)}</span>
                    </div>
                    <div style="font-size:15.5px;font-weight:900;color:var(--text-main);">${esc(p.name)}</div>
                  </div>
                </label>
                <div style="flex-shrink:0;display:flex;flex-direction:column;align-items:flex-end;gap:3px;">
                  <span style="font-size:10.5px;font-weight:800;color:var(--text-sub);">建議時段</span>
                  <input type="time" class="form-control ai-place-time" data-place-idx="${idx}" value="${esc(p.suggestedTime)}" style="padding:4px 6px;font-size:13px;font-weight:800;width:96px;" />
                </div>
              </div>

              <div style="font-size:12.6px;font-weight:800;color:${p.status === 'danger' ? 'var(--alert-deep)' : p.status === 'warn' ? 'var(--amber-text)' : 'var(--sage-deep)'};">
                ${p.status === 'danger' ? '🚨' : p.status === 'warn' ? '⚠️' : '✅'} ${esc(p.statusReason)}
              </div>

              <div class="ai-hours-grid">
                <div><strong>🕒 營業時間：</strong>${esc(p.businessHours)}</div>
                <div><strong>🚫 公休日（定休日）：</strong>${esc(p.closedDays)}</div>
                <div><strong>⏱️ 最後入場／L.O.：</strong>${esc(p.lastOrderOrEntry)}</div>
                <div><strong>📞 是否需預約：</strong>${esc(p.reservationRequired)}</div>
                <div><strong>📍 地址：</strong>${esc(p.address)}</div>
              </div>

              <div class="ai-family-box">
                <div style="font-weight:900;color:var(--sage-deep);">👨‍👩‍👧‍👦 一家四口自駕親子評估</div>
                <div><strong>🅿️ 停車難度：</strong>${esc(p.familyAssessment.parking)}</div>
                <div><strong>🛞 推車／幼兒友善：</strong>${esc(p.familyAssessment.strollerAndKids)}</div>
                <div><strong>🚗 車程順路度：</strong>${esc(p.familyAssessment.routeSmoothness)}</div>
              </div>

              ${p.notes ? `<div style="font-size:12.3px;color:var(--text-sub);">📝 ${esc(p.notes)}</div>` : ''}

              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <a class="btn btn-xs btn-sage" href="${esc(p.googleMapsCheckUrl)}" target="_blank" rel="noopener">🗺️ Google Maps 複查營業與位置</a>
                ${p.mapCode ? `<span class="badge badge-coral">MC ${esc(p.mapCode)}</span>` : ''}
              </div>
            </article>
          `;
            })
            .join('')}

          ${
            evalResult.sources && evalResult.sources.length > 0
              ? `
            <div style="font-size:11.5px;color:var(--text-sub);background:var(--bg-page);padding:8px 10px;border-radius:10px;">
              <div style="font-weight:800;margin-bottom:3px;">🔎 Google 聯網參考來源：</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${evalResult.sources
                  .map(
                    (s) =>
                      `<a href="${esc(s.uri)}" target="_blank" rel="noopener" style="text-decoration:underline;font-size:11.5px;">${esc(s.title).slice(0, 32)}</a>`
                  )
                  .join('・')}
              </div>
            </div>
          `
              : ''
          }

          <button type="button" class="btn btn-primary btn-block" id="aiConfirmAddBtn">
            ➕ 一鍵加入勾選地點至「${esc(targetBtnLabel)}」
          </button>
        `;

        const updateConfirmBtnText = () => {
          const cnt = resultsArea.querySelectorAll('.ai-place-chk:checked').length;
          const btn = resultsArea.querySelector('#aiConfirmAddBtn');
          if (!btn) return;
          btn.disabled = cnt === 0;
          btn.textContent =
            cnt > 0
              ? `➕ 一鍵加入勾選的 ${cnt} 個地點至「${targetBtnLabel}」`
              : '請至少勾選 1 個地點以加入行程';
        };
        updateConfirmBtnText();

        resultsArea.querySelectorAll('.ai-place-chk').forEach((chk) => {
          chk.addEventListener('change', updateConfirmBtnText);
        });

        resultsArea.querySelector('#aiConfirmAddBtn')?.addEventListener('click', () => {
          const checkedBoxes = Array.from(resultsArea.querySelectorAll('.ai-place-chk:checked'));
          if (checkedBoxes.length === 0) return;

          const ts = nowIso();
          let addedCount = 0;

          if (mode === 'planner') {
            const br = (state.routePlanner?.branches || []).find((b) => b.id === selectedBranchId && !b.deleted);
            const pl = br?.plans?.find((p) => p.id === selectedPlanId);
            if (!br || !pl) {
              showToast('找不到目標預排方案，請重新選擇');
              return;
            }
            if (!Array.isArray(pl.items)) pl.items = [];

            for (const box of checkedBoxes) {
              const idx = Number(box.dataset.placeIdx);
              const place = evalResult.places[idx];
              if (!place) continue;
              const customTime = resultsArea.querySelector(`.ai-place-time[data-place-idx="${idx}"]`)?.value || place.suggestedTime;
              const itemPayload = buildItineraryPayloadFromAiPlace(place, selectedDay, customTime);
              pl.items.push(itemPayload);
              addedCount++;
            }

            pl.items.sort((a, b) => (Number(a.day) - Number(b.day)) || (a.time || '').localeCompare(b.time || ''));
            if (!Array.isArray(pl.days)) pl.days = [];
            if (!pl.days.includes(Number(selectedDay))) {
              pl.days.push(Number(selectedDay));
              pl.days.sort((a, b) => a - b);
            }
            pl.updatedAt = ts;
            br.updatedAt = ts;
            state.routePlanner.updatedAt = ts;

            commitState(true);
            closeModal();
            switchTab('planner');
            showToast(`✨ 已加入 ${addedCount} 個 AI 評估地點至預排「${pl.code}」並觸發同步！`);
          } else {
            for (const box of checkedBoxes) {
              const idx = Number(box.dataset.placeIdx);
              const place = evalResult.places[idx];
              if (!place) continue;
              const customTime = resultsArea.querySelector(`.ai-place-time[data-place-idx="${idx}"]`)?.value || place.suggestedTime;
              const itemPayload = buildItineraryPayloadFromAiPlace(place, selectedDay, customTime);
              state.itinerary.push({
                id: generateId('itin'),
                ...itemPayload,
                visited: false,
                updatedAt: ts,
                deleted: false
              });
              addedCount++;
            }

            ui.selectedDay = Number(selectedDay);
            commitState(true);
            closeModal();
            switchTab('itinerary');
            showToast(`✨ 已加入 ${addedCount} 個 AI 評估地點至「正式行程 Day ${selectedDay}」並觸發同步！`);
          }
        });
      };

      // Mode Switch Events
      body.querySelectorAll('[data-ai-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextMode = btn.dataset.aiMode;
          if (nextMode === 'planner' && activeBranches.length === 0) return;
          mode = nextMode;
          body.querySelectorAll('[data-ai-mode]').forEach((b) => b.classList.toggle('active', b.dataset.aiMode === mode));
          renderTargetSelectors();
          if (evalResult) renderResults();
        });
      });

      body.querySelector('#aiGoSettingsBtn')?.addEventListener('click', () => {
        openSettingsModal('ai');
      });

      textEl.addEventListener('input', updateUrlNotices);
      urlEl.addEventListener('input', updateUrlNotices);

      // Click / Drag & Drop / Paste images
      dropzone.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        addImageFiles(e.target.files);
        fileInput.value = '';
      });
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer?.files) addImageFiles(e.dataTransfer.files);
      });
      body.addEventListener('paste', (e) => {
        const items = Array.from(e.clipboardData?.items || []);
        const imageFiles = items
          .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
          .map((it) => it.getAsFile())
          .filter(Boolean);
        if (imageFiles.length > 0) {
          addImageFiles(imageFiles);
        }
      });

      // Run Evaluation
      runBtn.addEventListener('click', async () => {
        if (isLoading) return;
        const userText = textEl.value.trim();
        const userUrl = urlEl.value.trim();
        if (!userText && !userUrl && uploadedImages.length === 0) {
          showToast('請至少輸入景點文字、貼上網址或上傳一張截圖喔！');
          return;
        }
        const apiKey = (state.integrations?.geminiApiKey || '').trim();
        if (!apiKey) {
          showToast('🔑 請先至設定頁填入您的 Gemini API Key');
          openSettingsModal('ai');
          return;
        }

        isLoading = true;
        runBtn.disabled = true;
        runBtn.textContent = '⏳ AI 聯網查核中，請稍候...';
        evalResult = null;
        resultsArea.innerHTML = '';
        statusArea.innerHTML = `<div class="ai-status-box is-loading">✨ 正在呼叫 Gemini 聯網查詢營業時間與評估順路度...</div>`;

        const meta = getDayMeta(selectedDay);
        const existingDayItems = getContextExistingItems();
        const info = state.tripInfo || {};
        const familyDesc = `${info.adults || 2} 大 ${info.children || 2} 小（${info.childAgesNote || '一家四口含幼兒推車自駕'}）`;

        try {
          evalResult = await evaluateItineraryWithGemini({
            apiKey,
            preferredModel: state.integrations?.geminiModel || DEFAULT_GEMINI_MODEL,
            enableSearch: state.integrations?.geminiEnableSearch !== false,
            targetDay: selectedDay,
            targetDateStr: meta.isoDate,
            targetWeekdayLabel: meta.weekdayLabel,
            existingDayItems,
            userText,
            userUrl,
            images: uploadedImages,
            tripTitle: info.title,
            familyDesc,
            onProgress: (msg) => {
              statusArea.innerHTML = `<div class="ai-status-box is-loading">${esc(msg)}</div>`;
            }
          });
          statusArea.innerHTML = '';
          renderResults();
        } catch (err) {
          statusArea.innerHTML = renderAiErrorBoxHtml(err.message || 'AI 評估發生錯誤', err.technicalDetails || '');
        } finally {
          isLoading = false;
          runBtn.disabled = false;
          runBtn.textContent = '✨ 重新聯網查詢並評估';
        }
      });

      renderTargetSelectors();
      updateUrlNotices();
    }
  );
}

function openSettingsModal(focusSection = null) {
  const cfg = syncManager.loadConfig();
  const cfgJsonText = cfg.firebaseConfig ? JSON.stringify(cfg.firebaseConfig, null, 2) : '';
  const integ = state.integrations || {
    calendarUrl: '',
    calendarToken: '',
    geminiApiKey: '',
    geminiModel: DEFAULT_GEMINI_MODEL
  };

  openModal(
    '⚙️ CREM Go! 雲端同步、日曆與 AI 設定',
    `
    <div style="display:flex;flex-direction:column;gap:14px;">
      <!-- Current Sync Status -->
      <div class="card card-cream" style="padding:12px;">
        <div style="display:flex;align-items:center;gap:8px;font-weight:800;font-size:14px;">
          <span class="sync-dot status-${ui.syncStatus.status}"></span>
          <span>目前狀態：${esc(ui.syncStatus.detail)}</span>
        </div>
        <p style="margin:6px 0 0;font-size:12px;color:var(--text-sub);">
          所有編輯一律優先存於手機本機（Offline-First），沒網路也能正常查行程、MapCode 與大字卡；雙端同步採最新時間自動合併（Last-Write-Wins），不會覆蓋另一半的修改。
        </p>
      </div>

      <!-- Carol Mode (老婆模式) Quick Switch -->
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;border:1.5px solid var(--border-soft);border-radius:16px;padding:13px;background:var(--bg-page);">
        <div style="min-width:0;flex:1;">
          <div style="font-weight:800;font-size:14.5px;color:var(--text-main);">Carol Mode（老婆模式）</div>
          <div style="font-size:12px;color:var(--text-sub);margin-top:2px;">隱藏所有分頁與複雜功能，只保留單頁極簡時間軸、飯店大圖與點字即改（保留右上角育嬰室 SOS）</div>
        </div>
        <button type="button" class="btn btn-sm ${ui.carolMode ? 'btn-primary' : 'btn-cream'}" id="settingsCarolModeBtn" style="flex-shrink:0;">
          ${ui.carolMode ? '已開啟' : '開啟'}
        </button>
      </div>

      <!-- Font Style Switcher (Live Preview + Cloud Sync) -->
      <div id="fontSettingsSection" style="display:flex;flex-direction:column;gap:9px;border:1.5px solid var(--border-soft);border-radius:16px;padding:13px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="font-weight:800;font-size:14.5px;">Aa 字體風格（即時預覽切換）</div>
          <span class="badge badge-cream">雙端同步</span>
        </div>
        <p style="margin:0;font-size:12px;color:var(--text-sub);">保留溫柔奶油白配色，點選即可即時切換全站字體質感：</p>
        <div class="font-theme-grid">
          ${FONT_THEMES.map((f) => {
            const isCurrent = (state.preferences?.fontTheme || 'jp-minimal') === f.key;
            return `
              <button type="button" class="font-theme-card ${isCurrent ? 'active' : ''}" data-select-font="${esc(f.key)}">
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <strong style="font-size:13.5px;color:var(--text-main);">${esc(f.name)}</strong>
                    <span class="badge ${isCurrent ? 'badge-coral' : 'badge-cream'}" style="font-size:10.5px;">${esc(f.tag)}</span>
                  </div>
                  <div class="font-sample-${esc(f.key)}" style="font-size:14px;color:var(--text-main);margin-top:3px;letter-spacing:0.03em;">
                    ${esc(f.sample)}
                  </div>
                  <div style="font-size:11.5px;color:var(--text-sub);margin-top:2px;">${esc(f.desc)}</div>
                </div>
                <span style="font-size:15px;color:${isCurrent ? 'var(--coral-deep)' : 'var(--text-muted)'};flex-shrink:0;">
                  ${isCurrent ? '✓' : '○'}
                </span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Firebase Family Room Sync -->
      <form id="firebaseSyncForm" style="display:flex;flex-direction:column;gap:10px;border:1.5px solid var(--border-soft);border-radius:16px;padding:13px;">
        <div style="font-weight:900;font-size:15px;">☁️ Firebase Firestore 免註冊雙端即時同步</div>
        <p style="margin:0;font-size:12px;color:var(--text-sub);">在 iPhone PWA 與 Fold 8 APK 貼上同一份 Firebase Config，並輸入同一組「家庭同步碼」，免登入即自動即時同步！</p>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">家庭房間代號（Room ID）</label>
            <input class="form-control" id="syncRoomId" value="${esc(cfg.roomId || '')}" placeholder="例如：fuji2026family" />
          </div>
          <div class="form-group">
            <label class="form-label">簡易通關碼（Passcode）</label>
            <input type="password" class="form-control" id="syncPasscode" value="${esc(cfg.passcode || '')}" placeholder="例如：8888" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">貼上您的 Firebase Config（JSON 或 JS 物件皆可，僅存於您的手機）</label>
          <textarea class="form-control" id="syncFbConfig" style="min-height:110px;font-family:monospace;font-size:12px;" placeholder='{\n  "apiKey": "AIza...",\n  "authDomain": "xxx.firebaseapp.com",\n  "projectId": "xxx",\n  "appId": "1:xxx:web:xxx"\n}'>${esc(cfgJsonText)}</textarea>
        </div>
        <div class="form-row-2">
          <button type="submit" class="btn btn-sage">🔗 儲存並啟動即時同步</button>
          <button type="button" class="btn btn-cream" id="disableSyncBtn">📴 停用（切回純本機）</button>
        </div>
      </form>

      <!-- Google Calendar Apps Script Bridge (Optional) -->
      <form id="calendarSettingsForm" style="display:flex;flex-direction:column;gap:10px;border:1.5px solid var(--border-soft);border-radius:16px;padding:13px;">
        <div style="font-weight:900;font-size:15px;">📅 Google 日曆自動同步（Apps Script 橋接・選填）</div>
        <p style="margin:0;font-size:12px;color:var(--text-sub);">設定後，新增／編輯／刪除訂房免費取消期限、入住退房、租車與接送日期時將自動同步至您的 Google 日曆，並透過 Firestore 同步給另一支手機（絕不寫死在程式碼中）。</p>
        <div class="form-group">
          <label class="form-label">Google 日曆同步網址（Apps Script Web App URL）</label>
          <input type="url" class="form-control" id="calBridgeUrl" value="${esc(integ.calendarUrl || '')}" placeholder="https://script.google.com/macros/s/.../exec" />
        </div>
        <div class="form-group">
          <label class="form-label">日曆同步暗號（Token）</label>
          <div class="secret-input-wrap">
            <input type="password" class="form-control" id="calBridgeToken" value="${esc(integ.calendarToken || '')}" placeholder="自訂驗證暗號（與 Apps Script 一致）" />
            <button type="button" class="btn btn-xs btn-cream" data-toggle-secret="calBridgeToken">👁️</button>
          </div>
        </div>
        <div class="form-row-2">
          <button type="submit" class="btn btn-primary">💾 儲存日曆設定</button>
          <button type="button" class="btn btn-sage" id="testCalBridgeBtn">🧪 測試連線</button>
        </div>
        <div id="calTestStatus"></div>
        <details style="font-size:12px;color:var(--text-sub);">
          <summary style="cursor:pointer;font-weight:800;color:var(--text-main);">📖 如何建立個人 Apps Script 橋接？（1 分鐘免費設定）</summary>
          <div style="margin-top:6px;line-height:1.5;">
            1. 前往 script.google.com 建立新專案，貼上以下程式碼並修改 <code>SECRET_TOKEN</code>。<br>
            2. 點右上角「部署 → 新增部署 → 網頁應用程式」，執行身分選「我」，誰可以存取選「所有人」，複製網址貼到上方即可。
          </div>
          <div class="code-preview-box">${esc(APPS_SCRIPT_TEMPLATE)}</div>
          <button type="button" class="btn btn-xs btn-outline" id="copyAppsScriptBtn" style="margin-top:6px;">📋 複製 Apps Script 範例碼</button>
        </details>
      </form>

      <!-- Gemini AI Smart Planner Settings (Optional) -->
      <form id="aiSettingsForm" style="display:flex;flex-direction:column;gap:10px;border:1.5px solid var(--border-soft);border-radius:16px;padding:13px;">
        <div style="font-weight:900;font-size:15px;">✨ AI 智慧行程評估（Gemini API・選填）</div>
        <p style="margin:0;font-size:12px;color:var(--text-sub);">填入您的 Google AI Studio Gemini API Key，即可在行程頁與預排頁使用「✨ AI 評估加入」自動聯網查營業時間、公休日與一家四口自駕順路度。設定僅存本機與您的 Firestore 房間。</p>
        <div class="form-group">
          <label class="form-label">Gemini API Key（密碼遮罩保護）</label>
          <div class="secret-input-wrap">
            <input type="password" class="form-control" id="geminiApiKeyInput" value="${esc(integ.geminiApiKey || '')}" placeholder="AIza..." autocomplete="off" />
            <button type="button" class="btn btn-xs btn-cream" data-toggle-secret="geminiApiKeyInput">👁️</button>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Gemini 模型名稱（預設 ${DEFAULT_GEMINI_MODEL}；備援順序：3.8-flash → 3.6-flash → 3.5-flash-lite）</label>
          <input type="text" class="form-control" id="geminiModelInput" value="${esc(integ.geminiModel || DEFAULT_GEMINI_MODEL)}" placeholder="${DEFAULT_GEMINI_MODEL}" />
        </div>
        <label style="display:flex;align-items:flex-start;gap:9px;background:var(--bg-page);border:1px solid var(--border-soft);border-radius:12px;padding:10px 11px;cursor:pointer;">
          <input type="checkbox" id="geminiEnableSearchInput" ${integ.geminiEnableSearch !== false ? 'checked' : ''} style="width:17px;height:17px;margin-top:2px;accent-color:var(--coral);flex-shrink:0;" />
          <span style="font-size:12.2px;line-height:1.5;color:var(--text-main);">
            <strong>啟用 Google 即時聯網查詢</strong><br>
            <span style="color:var(--text-sub);">免費版 API Key 通常無聯網額度，未綁卡建議關閉或交由系統遇 429／額度受限時自動降級為純模型評估。</span>
          </span>
        </label>
        <button type="submit" class="btn btn-ai-sparkle btn-block">💾 儲存 AI 設定</button>
      </form>

      <!-- Manual JSON Backup & Transfer -->
      <div style="border:1.5px solid var(--border-soft);border-radius:16px;padding:13px;display:flex;flex-direction:column;gap:10px;">
        <div style="font-weight:900;font-size:15px;">📦 手動 JSON 備份與無網路雙端互通</div>
        <div class="form-row-2">
          <button type="button" class="btn btn-outline" id="exportJsonFileBtn">⬇️ 匯出 JSON 備份檔</button>
          <button type="button" class="btn btn-outline" id="copyJsonBtn">📋 複製同步資料字串</button>
        </div>
        <div class="form-group">
          <label class="form-label">匯入 JSON 檔案（或貼上另一支手機複製的 JSON）</label>
          <input type="file" accept=".json,application/json" id="importJsonFile" class="form-control" style="padding:7px;" />
          <textarea class="form-control" id="importJsonText" placeholder="或直接在此貼上 JSON 備份字串..." style="min-height:70px;font-family:monospace;font-size:12px;margin-top:6px;"></textarea>
        </div>
        <div class="form-row-2">
          <button type="button" class="btn btn-primary" id="importMergeBtn">🔀 智慧合併匯入 (LWW)</button>
          <button type="button" class="btn btn-cream" id="importReplaceBtn">♻️ 完整覆蓋還原</button>
        </div>
      </div>

      <!-- Demo Data Management -->
      <div style="border:1.5px solid rgba(217,107,107,0.35);background:var(--alert-soft);border-radius:16px;padding:13px;display:flex;flex-direction:column;gap:9px;">
        <div style="font-weight:900;font-size:14.5px;color:var(--alert-deep);">🧹 範例資料管理</div>
        <div class="form-row-2">
          <button type="button" class="btn btn-alert" id="clearDemoBtn">🗑️ 清空範例開始規劃新旅程</button>
          <button type="button" class="btn btn-outline" id="reloadDemoBtn">🗻 重新載入富士山示範行程</button>
        </div>
      </div>
    </div>
  `,
    (body) => {
      // Carol Mode Toggle inside Settings
      body.querySelector('#settingsCarolModeBtn')?.addEventListener('click', () => {
        toggleCarolMode(!ui.carolMode);
      });

      // Live Font Theme Switcher
      body.querySelectorAll('[data-select-font]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.selectFont;
          applyFontTheme(key, { save: true });
          body.querySelectorAll('[data-select-font]').forEach((card) => {
            const active = card.dataset.selectFont === key;
            card.classList.toggle('active', active);
            const badge = card.querySelector('.badge');
            if (badge) {
              badge.classList.toggle('badge-coral', active);
              badge.classList.toggle('badge-cream', !active);
            }
            const mark = card.lastElementChild;
            if (mark) {
              mark.textContent = active ? '✓' : '○';
              mark.style.color = active ? 'var(--coral-deep)' : 'var(--text-muted)';
            }
          });
          const themeObj = FONT_THEMES.find((f) => f.key === key);
          showToast(`Aa 已切換為「${themeObj?.name || key}」字體風格`);
        });
      });

      // Secret visibility toggles
      body.querySelectorAll('[data-toggle-secret]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = body.querySelector(`#${btn.dataset.toggleSecret}`);
          if (!target) return;
          const isPwd = target.type === 'password';
          target.type = isPwd ? 'text' : 'password';
          btn.textContent = isPwd ? '🙈' : '👁️';
        });
      });

      // Scroll to requested section if opened from Calendar / AI prompt
      if (focusSection === 'calendar') {
        setTimeout(() => body.querySelector('#calendarSettingsForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      } else if (focusSection === 'ai') {
        setTimeout(() => body.querySelector('#aiSettingsForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      }

      body.querySelector('#firebaseSyncForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const roomId = body.querySelector('#syncRoomId').value.trim();
        const passcode = body.querySelector('#syncPasscode').value.trim();
        const rawCfg = body.querySelector('#syncFbConfig').value.trim();
        if (!roomId || !passcode) {
          showToast('請填寫「家庭房間代號」與「簡易通關碼」');
          return;
        }
        try {
          const parsedCfg = CloudSyncManager.parseFirebaseConfigInput(rawCfg);
          syncManager.saveConfig({ enabled: true, roomId, passcode, firebaseConfig: parsedCfg });
          const ok = await syncManager.connect();
          if (ok) {
            showToast(`☁️ 成功連線家庭同步房「${roomId}」！`);
            closeModal();
          } else {
            showToast('連線遇到問題，請檢查 Firebase Config 與 Firestore 規則');
          }
        } catch (err) {
          showToast(`❌ ${err.message}`);
        }
      });

      body.querySelector('#disableSyncBtn').addEventListener('click', () => {
        syncManager.disableSync();
        showToast('已切回純本機離線優先模式');
        closeModal();
      });

      // Google Calendar Bridge Save & Test
      const saveCalendarInputs = () => {
        const url = body.querySelector('#calBridgeUrl').value.trim();
        const token = body.querySelector('#calBridgeToken').value.trim();
        state.integrations = saveLocalIntegrations({
          ...(state.integrations || {}),
          calendarUrl: url,
          calendarToken: token,
          updatedAt: nowIso()
        });
        commitState(true);
        return { url, token };
      };

      body.querySelector('#calendarSettingsForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const { url } = saveCalendarInputs();
        showToast(url ? '📅 已儲存 Google 日曆同步設定（並同步至房間）' : '📅 已清除 Google 日曆同步網址');
      });

      body.querySelector('#testCalBridgeBtn').addEventListener('click', async () => {
        const { url, token } = saveCalendarInputs();
        const box = body.querySelector('#calTestStatus');
        if (!url) {
          box.innerHTML = `<div class="ai-status-box is-error">⚠️ 請先填入 Google 日曆同步網址（Apps Script URL）</div>`;
          return;
        }
        box.innerHTML = `<div class="ai-status-box is-loading">🧪 正在測試 Apps Script 日曆橋接連線...</div>`;
        try {
          const res = await testCalendarConnection(url, token);
          box.innerHTML = `<div class="ai-tip-banner is-yt">${esc(res.message)}</div>`;
          showToast('✅ Google 日曆橋接測試成功！');
        } catch (err) {
          box.innerHTML = `<div class="ai-status-box is-error">❌ ${esc(err.message)}</div>`;
        }
      });

      body.querySelector('#copyAppsScriptBtn')?.addEventListener('click', () => {
        copyText(APPS_SCRIPT_TEMPLATE, 'Apps Script 範例碼');
      });

      // Gemini AI Settings Save
      body.querySelector('#aiSettingsForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const apiKey = body.querySelector('#geminiApiKeyInput').value.trim();
        const model = body.querySelector('#geminiModelInput').value.trim() || DEFAULT_GEMINI_MODEL;
        const enableSearch = body.querySelector('#geminiEnableSearchInput')?.checked !== false;
        state.integrations = saveLocalIntegrations({
          ...(state.integrations || {}),
          geminiApiKey: apiKey,
          geminiModel: model,
          geminiEnableSearch: enableSearch,
          updatedAt: nowIso()
        });
        body.querySelector('#geminiModelInput').value = state.integrations.geminiModel;
        commitState(true);
        showToast(
          `✨ 已儲存 Gemini AI 設定（${state.integrations.geminiModel}・${enableSearch ? '聯網＋自動降級' : '純模型免費模式'}）`
        );
      });

      body.querySelector('#exportJsonFileBtn').addEventListener('click', () => {
        downloadStateJsonFile(state);
        showToast('⬇️ 已下載 CREM Go! JSON 備份檔');
      });

      body.querySelector('#copyJsonBtn').addEventListener('click', () => {
        copyText(exportStateAsJsonString(state), '完整旅程 JSON 資料');
      });

      body.querySelector('#importJsonFile').addEventListener('change', (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          body.querySelector('#importJsonText').value = String(reader.result || '');
          showToast('已讀取檔案內容，請點「智慧合併匯入」或「完整覆蓋還原」');
        };
        reader.readAsText(file);
      });

      const handleImport = (mode) => {
        const raw = body.querySelector('#importJsonText').value;
        if (!raw.trim()) {
          showToast('請先選擇 JSON 檔案或貼上 JSON 字串');
          return;
        }
        try {
          state = parseImportedStateJson(raw, state, mode);
          commitState(true);
          if (ui.leafletMap) syncMapMarkers(true);
          closeModal();
          showToast(mode === 'merge' ? '🔀 已透過 LWW 智慧合併匯入資料！' : '♻️ 已完整覆蓋還原旅程資料！');
        } catch (err) {
          showToast(`❌ 匯入失敗：${err.message}`);
        }
      };

      body.querySelector('#importMergeBtn').addEventListener('click', () => handleImport('merge'));
      body.querySelector('#importReplaceBtn').addEventListener('click', () => {
        if (confirm('確定要以匯入的資料完整覆蓋目前手機上的旅程內容嗎？')) handleImport('replace');
      });

      body.querySelector('#clearDemoBtn').addEventListener('click', () => {
        if (confirm('確定要清空所有示範行程、地標與飯店，從空白開始規劃新旅程嗎？（已設定的日曆與 AI 金鑰會自動保留）')) {
          const keepInteg = state.integrations;
          state = createEmptyState();
          if (keepInteg) state.integrations = keepInteg;
          ui.selectedDay = 1;
          commitState(true);
          if (ui.leafletMap) syncMapMarkers(false);
          closeModal();
          showToast('✨ 已清空範例！歡迎開始規劃您的專屬旅程');
        }
      });

      body.querySelector('#reloadDemoBtn').addEventListener('click', () => {
        if (confirm('確定要重新載入「富士山 5 天 4 夜親子自駕」示範資料嗎？目前資料將被覆蓋（已設定的日曆與 AI 金鑰會保留）。')) {
          const keepInteg = state.integrations;
          state = createDemoState();
          if (keepInteg) state.integrations = keepInteg;
          ui.selectedDay = 1;
          commitState(true);
          if (ui.leafletMap) syncMapMarkers(true);
          closeModal();
          showToast('🗻 已重新載入富士山親子自駕示範資料！');
        }
      });
    }
  );
}

/* ==========================================================================
   Master Render & Initialization
   ========================================================================== */
function renderAll() {
  updateHeaderMeta();
  updateSmartPackingBadge();
  renderHomeTab();
  renderItineraryTab();
  renderPlannerTab();
  renderMapFloatingBar();
  renderMapSidebar();
  renderFlightHotelTab();
  renderFoodShopTab();
  renderPrepareTab();
  renderSakuraTab();
  if (ui.carolMode) {
    renderCarolModeView();
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  // Capacitor 原生 APK 直接讀取本機打包資源，不註冊 SW 並清除舊快取避免卡舊版
  const isCapacitorNative =
    typeof window.Capacitor !== 'undefined' &&
    typeof window.Capacitor.isNativePlatform === 'function' &&
    window.Capacitor.isNativePlatform();

  if (isCapacitorNative) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((r) => r.unregister());
    }).catch(() => {});
    if ('caches' in window) {
      caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
    }
    return;
  }

  if (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service Worker 註冊失敗:', err);
    });
  }
}

function initApp() {
  // Bottom Nav Tabs (5 core tabs)
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Hub Sub-Tabs (機酒 / 食買 / 行李與日語)
  document.querySelectorAll('.hub-subtab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchHubSub(btn.dataset.hubSub));
  });

  // Global SOS Emergency Button
  document.getElementById('globalSosBtn')?.addEventListener('click', activateGlobalSos);

  // Carol Mode (老婆模式) Header Toggle
  document.getElementById('carolModeToggleBtn')?.addEventListener('click', () => {
    toggleCarolMode(!ui.carolMode);
  });

  // Settings & Top-Left Brand Logo -> ALWAYS returns to Home & resets scroll to top
  document.getElementById('openSettingsBtn')?.addEventListener('click', () => openSettingsModal());
  document.getElementById('brandLogoHome')?.addEventListener('click', goHome);

  // Window Resize listener for Leaflet map (Fold 8 fold/unfold + rotation)
  window.addEventListener('resize', () => {
    if (ui.activeTab === 'map') {
      scheduleMapInvalidate(false, 150);
    }
  });

  // Modal & Big Card Close Handlers
  document.getElementById('modalCloseBtn')?.addEventListener('click', closeModal);
  document.getElementById('modalBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') closeModal();
  });
  document.getElementById('bigCardCloseBtn')?.addEventListener('click', closeBigCard);

  // Tap / Click outside pending-delete card automatically restores it
  const dismissSwipeOutside = (e) => {
    if (!activeSwipeDelWrap) return;
    if (!activeSwipeDelWrap.contains(e.target)) {
      closeActiveSwipeDelete();
    }
  };
  document.addEventListener('touchstart', dismissSwipeOutside, { passive: true });
  document.addEventListener('mousedown', dismissSwipeOutside);

  // Keyboard Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeActiveSwipeDelete();
      closeModal();
      closeBigCard();
    }
  });

  applyFontTheme(state.preferences?.fontTheme || 'jp-minimal', { save: false });
  renderAll();
  switchTab('home', { scrollTop: false });
  applyCarolModeUI();
  registerServiceWorker();
  syncManager.initIfConfigured();
  loadWeather(ui.selectedWeatherSpot, false);
}

document.addEventListener('DOMContentLoaded', initApp);
