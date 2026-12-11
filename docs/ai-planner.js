/**
 * CREM Go! — ✨ AI 智慧行程評估與加入模組（Gemini REST API＋Google Search 聯網查詢）
 * - 嚴禁寫死 API Key：由使用者於設定頁輸入並存於 localStorage 與 Firestore 同步房
 * - 支援多張截圖前端 Canvas 壓縮（最長邊 1280px、JPEG 0.8）
 * - 啟用 tools: [{ google_search: {} }]（不設 responseMimeType，改單一 json 區塊＋容錯解析）
 * - 公開 YouTube 連結優先嘗試 file_data.file_uri，失敗自動降級交由 google_search 查詢
 * - 內建 429 / 503 高負載自動降級備援模型與繁體中文友善提示
 */

import { DEFAULT_GEMINI_MODEL, GEMINI_FALLBACK_MODELS, normalizeGeminiModelName } from './data.js';

const FALLBACK_MODELS = GEMINI_FALLBACK_MODELS;
const UNVERIFIED_LABEL = '查無確切資訊，出發前請複查';

export function containsInstagramUrl(text = '') {
  return /(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|instagr\.am)\//i.test(String(text || ''));
}

/**
 * 擷取公開 YouTube 網址並正規化為標準 watch?v= 格式
 */
export function extractYouTubeUrls(text = '') {
  const src = String(text || '');
  const regex = /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?[^\s]*v=([A-Za-z0-9_-]{11})|shorts\/([A-Za-z0-9_-]{11})|live\/([A-Za-z0-9_-]{11}))|youtu\.be\/([A-Za-z0-9_-]{11}))/gi;
  const seen = new Set();
  const urls = [];
  let m;
  while ((m = regex.exec(src)) !== null) {
    const vid = m[1] || m[2] || m[3] || m[4];
    if (vid && !seen.has(vid)) {
      seen.add(vid);
      urls.push(`https://www.youtube.com/watch?v=${vid}`);
    }
  }
  return urls;
}

/**
 * 前端 Canvas 圖片壓縮：最長邊限制 1280px、輸出 JPEG 品質 0.8
 */
export function compressImageFileToJpeg(file, maxSide = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('僅支援圖片檔案（JPG / PNG / WebP / HEIC 等）'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('圖片解析失敗，請換一張截圖試試'));
      img.onload = () => {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) {
          reject(new Error('無法取得圖片尺寸'));
          return;
        }

        if (w > maxSide || h > maxSide) {
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        const approxBytes = Math.round((base64.length * 3) / 4);

        resolve({
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: file.name || 'screenshot.jpg',
          mimeType: 'image/jpeg',
          base64,
          dataUrl,
          width: w,
          height: h,
          sizeKB: Math.max(1, Math.round(approxBytes / 1024))
        });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/**
 * 容錯解析 Gemini 回傳文字中的單一 JSON 區塊
 */
export function extractJsonFromAiText(rawText) {
  const text = String(rawText || '').trim();
  if (!text) throw new Error('AI 回傳空白內容，請稍後重試');

  const candidates = [];

  // 1. 優先抓取 ```json ... ``` 區塊
  const fencedRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let match;
  while ((match = fencedRegex.exec(text)) !== null) {
    if (match[1]) candidates.push(match[1].trim());
  }

  // 2. 抓取最外層 { ... }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(text.slice(firstBrace, lastBrace + 1).trim());
  }

  // 3. 嘗試整段文字
  candidates.push(text);

  for (const cand of candidates) {
    try {
      return JSON.parse(cand);
    } catch {
      // 容錯清理尾隨逗號與控制字元
      try {
        const cleaned = cand
          .replace(/,\s*([}\]])/g, '$1')
          .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
        return JSON.parse(cleaned);
      } catch {
        // continue to next candidate
      }
    }
  }

  throw new Error('AI 回傳格式無法解析為 JSON，請再按一次評估重試');
}

function buildEvaluatorPrompt({
  targetDay,
  targetDateStr,
  targetWeekdayLabel,
  existingDayItems,
  userText,
  userUrl,
  tripTitle,
  familyDesc,
  youtubeNote
}) {
  const existingLines =
    Array.isArray(existingDayItems) && existingDayItems.length > 0
      ? existingDayItems
          .map(
            (it, idx) =>
              `${idx + 1}. ${it.time || '--:--'}｜${it.title}${it.address ? `（${it.address}）` : ''}`
          )
          .join('\n')
      : '（該天目前尚無既有行程）';

  return `你是專精「日本富士山／東京親子自駕旅遊（一家四口含幼兒與推車）」的專業行程規劃與聯網查核助理。

【目標旅遊情境】
- 旅程名稱：${tripTitle || '日本富士山親子自駕'}
- 成員設定：${familyDesc || '一家四口（2 大 2 小／含幼兒推車自駕）'}
- 預計加入的目標日期：Day ${targetDay}｜${targetDateStr || '未定日期'}（${targetWeekdayLabel || '星期未定'}）
- 該天既有行程（請據此評估車程順路度與建議時段，避免繞遠路或時間衝突）：
${existingLines}

【使用者提供的資訊】
- 文字／貼文／關鍵字：
${userText || '（無文字）'}
- 參考網址：
${userUrl || '（無網址）'}
${youtubeNote ? `\n- 影片提示：${youtubeNote}` : ''}
（若附有截圖，請仔細辨識截圖中的店名、景點名、日文地址、時間與文字內容）

【務必遵守的查核與輸出規則】
1. 請主動使用 Google 搜尋（google_search）即時查核每個辨識出的日本景點／餐廳／商場的「最新營業時間」、「公休日（定休日）」、「最後入場或最後點餐時間（L.O.）」、「是否需要事前預約」、「日本地址」與「停車資訊」。
2. **嚴禁捏造任何資料！** 若網路查無確切營業時間、公休日、最後入場/L.O.、預約規定或 MapCode，請務必填寫「${UNVERIFIED_LABEL}」（mapCode 查無則留空字串 ""）。
3. **紅黃綠狀態燈號（status）強制判定規則**：
   - "danger"（紅燈）：若目標日期（${targetWeekdayLabel || '該日'}）**撞到公休日／定休日**、已歇業／季節休館、或建議抵達時段已接近／超過最後入場或打烊時間，**務必強制標為 "danger"** 並在 statusReason 開頭寫明「⚠️ 撞公休日」或「⚠️ 時間過晚」。
   - "warn"（黃燈）：需要事前預約／搶位、車程明顯繞路、停車較難、推車受限、或查無確切營業時間需出發前複查。
   - "ok"（綠燈）：目標日期確定有營業、時段充裕且對一家四口自駕親子友善順路。
4. 請只輸出**一個** \`\`\`json ... \`\`\` 程式碼區塊，不要夾雜多餘說明文字，JSON 結構必須嚴格符合以下格式：

\`\`\`json
{
  "overallSummary": "一句話總結本次評估重點與順路建議（繁體中文）",
  "places": [
    {
      "name": "地點中文名（可附日文原名）",
      "category": "親子景點 | 親子美食 | 母嬰採買 | 逛街採買 | 休息補給 | 住宿休息 | 自駕交通",
      "suggestedTime": "HH:mm（例如 14:30）",
      "stayDuration": "例如 1.5–2 小時",
      "address": "日本完整地址（查無請填 查無確切資訊，出發前請複查）",
      "mapQuery": "最適合在 Google Maps 搜尋的精準關鍵字或日文店名＋地名",
      "mapCode": "",
      "businessHours": "含星期對應的營業時間（查無請填 查無確切資訊，出發前請複查）",
      "closedDays": "公休日／定休日（例如 每週三公休、不定休、無休；查無請填 查無確切資訊，出發前請複查）",
      "lastOrderOrEntry": "最後入場或最後點餐 L.O.（查無請填 查無確切資訊，出發前請複查）",
      "reservationRequired": "免預約 / 建議預約 / 須事前預約＋說明（查無請填 查無確切資訊，出發前請複查）",
      "status": "ok | warn | danger",
      "statusReason": "簡潔明確說明為何亮此燈號（撞公休或時間過晚請放最前面）",
      "familyAssessment": {
        "parking": "停車場大小、收費與好停程度（查無請標註需複查）",
        "strollerAndKids": "推車通行、兒童椅、育嬰室／廁所與幼兒友善度",
        "routeSmoothness": "與 Day ${targetDay} 既有行程的相對位置與車程順路度"
      },
      "familyTags": {
        "nursingRoom": false,
        "hotWater70": false,
        "diaperTable": false,
        "cleanToilet": true,
        "strollerFriendly": true
      },
      "notes": "精簡實用備忘（必吃必玩或注意事項，寫入行程卡片用）"
    }
  ]
}
\`\`\``;
}

function normalizePlaceItem(raw, idx) {
  const safeStr = (val, fallback = UNVERIFIED_LABEL) => {
    const s = String(val ?? '').trim();
    return s || fallback;
  };
  const validCategories = ['親子景點', '親子美食', '母嬰採買', '逛街採買', '休息補給', '住宿休息', '自駕交通'];
  const cat = validCategories.includes(raw?.category) ? raw.category : '親子景點';
  const rawStatus = String(raw?.status || 'warn').toLowerCase();
  const status = ['ok', 'warn', 'danger'].includes(rawStatus) ? rawStatus : 'warn';

  const rawTime = String(raw?.suggestedTime || '').trim();
  const timeMatch = rawTime.match(/(\d{1,2}):(\d{2})/);
  const suggestedTime = timeMatch
    ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`
    : '14:00';

  const name = safeStr(raw?.name, `建議地點 #${idx + 1}`);
  const address = safeStr(raw?.address, UNVERIFIED_LABEL);
  const mapQuery = safeStr(raw?.mapQuery, address !== UNVERIFIED_LABEL ? `${name} ${address}` : name);

  return {
    tempId: `ai_place_${idx}_${Date.now()}`,
    name,
    category: cat,
    suggestedTime,
    stayDuration: safeStr(raw?.stayDuration, '約 1–1.5 小時'),
    address,
    mapQuery,
    mapCode: String(raw?.mapCode || '').trim(),
    businessHours: safeStr(raw?.businessHours, UNVERIFIED_LABEL),
    closedDays: safeStr(raw?.closedDays, UNVERIFIED_LABEL),
    lastOrderOrEntry: safeStr(raw?.lastOrderOrEntry, UNVERIFIED_LABEL),
    reservationRequired: safeStr(raw?.reservationRequired, UNVERIFIED_LABEL),
    status,
    statusReason: safeStr(raw?.statusReason, status === 'ok' ? '目標日期營業中且動線合適' : '出發前建議再複查最新營業資訊'),
    familyAssessment: {
      parking: safeStr(raw?.familyAssessment?.parking, UNVERIFIED_LABEL),
      strollerAndKids: safeStr(raw?.familyAssessment?.strollerAndKids, UNVERIFIED_LABEL),
      routeSmoothness: safeStr(raw?.familyAssessment?.routeSmoothness, '請依當日實際位置與車況微調順序')
    },
    familyTags: {
      nursingRoom: !!raw?.familyTags?.nursingRoom,
      hotWater70: !!raw?.familyTags?.hotWater70,
      diaperTable: !!raw?.familyTags?.diaperTable,
      cleanToilet: raw?.familyTags?.cleanToilet !== false,
      strollerFriendly: raw?.familyTags?.strollerFriendly !== false
    },
    notes: String(raw?.notes || '').trim(),
    googleMapsCheckUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
  };
}

async function callGeminiOnce({ apiKey, model, parts, useGoogleSearch = true }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  // 注意：啟用 google_search 工具時「絕對不可」同時設 responseMimeType: "application/json"
  const body = {
    contents: [
      {
        role: 'user',
        parts
      }
    ],
    generationConfig: {
      temperature: 0.3
    }
  };
  if (useGoogleSearch) {
    body.tools = [{ google_search: {} }];
  }

  let resp;
  try {
    resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  } catch (err) {
    const netErr = new Error(`無法連線至 Gemini API，請確認網路連線（${err.message || 'Network Error'}）`);
    netErr.code = 'NETWORK';
    netErr.httpStatus = 0;
    netErr.apiStatus = 'NETWORK_ERROR';
    netErr.rawMessage = err.message || 'Network Error';
    netErr.model = model;
    netErr.usedSearch = !!useGoogleSearch;
    throw netErr;
  }

  let data = null;
  try {
    data = await resp.json();
  } catch {
    data = null;
  }

  if (!resp.ok) {
    const apiMsg = data?.error?.message || `HTTP ${resp.status}`;
    const apiStatus = data?.error?.status || '';
    const err = new Error(apiMsg);
    err.httpStatus = resp.status;
    err.apiStatus = apiStatus;
    err.rawMessage = apiMsg;
    err.model = model;
    err.usedSearch = !!useGoogleSearch;
    throw err;
  }

  const candidate = data?.candidates?.[0];
  const textParts = (candidate?.content?.parts || [])
    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
    .filter(Boolean);
  const fullText = textParts.join('\n').trim();

  // 蒐集 Google Search Grounding 來源連結（若有）
  const chunks = candidate?.groundingMetadata?.groundingChunks || [];
  const sources = chunks
    .map((c) => c?.web)
    .filter((w) => w && w.uri)
    .map((w) => ({ title: w.title || w.uri, uri: w.uri }))
    .slice(0, 6);

  return { fullText, sources, model, usedSearch: !!useGoogleSearch };
}

function isOverloadOrRateLimit(err) {
  if (!err) return false;
  if (err.httpStatus === 429 || err.httpStatus === 503) return true;
  const st = String(err.apiStatus || '').toUpperCase();
  const msg = String(err.message || '').toLowerCase();
  return (
    st === 'RESOURCE_EXHAUSTED' ||
    st === 'UNAVAILABLE' ||
    msg.includes('overloaded') ||
    msg.includes('rate limit') ||
    msg.includes('quota')
  );
}

/**
 * 判斷是否為免費版 API Key 無 Google Search Grounding 額度／權限導致的錯誤
 * （遇 429 / 403 / 400 或 RESOURCE_EXHAUSTED 時立刻降級成不帶 google_search 重試）
 */
function shouldDowngradeSearch(err) {
  if (!err || err.code === 'NETWORK') return false;
  if (err.httpStatus === 429 || err.httpStatus === 403 || err.httpStatus === 400) return true;
  const st = String(err.apiStatus || '').toUpperCase();
  if (st === 'RESOURCE_EXHAUSTED' || st === 'PERMISSION_DENIED' || st === 'INVALID_ARGUMENT') return true;
  const msg = String(err.message || '').toLowerCase();
  return msg.includes('quota') || msg.includes('grounding') || msg.includes('google_search') || msg.includes('search');
}

function formatAttemptLogEntry(model, usedSearch, err) {
  const modeLabel = usedSearch ? '聯網' : '純模型';
  const code = err?.httpStatus ? `HTTP ${err.httpStatus}` : err?.code || 'ERR';
  const apiSt = err?.apiStatus ? ` (${err.apiStatus})` : '';
  const raw = String(err?.rawMessage || err?.message || 'Unknown error').slice(0, 260);
  return `[${model} / ${modeLabel}] ${code}${apiSt}: ${raw}`;
}

function buildFinalGeminiError(err, triedModels = [], attemptLogs = []) {
  let msg = '❌ AI 評估失敗，請稍後重試。';
  if (err) {
    if (err.code === 'NETWORK') {
      msg = err.message;
    } else if (err.httpStatus === 401 || err.httpStatus === 403) {
      msg = '🔑 Gemini API Key 無效或權限不足，請到「⚙️ 設定頁」檢查您的 API Key。';
    } else if (err.httpStatus === 404) {
      msg = `🤖 找不到指定的模型（${triedModels.join(' / ')}），請到設定頁確認模型名稱（建議使用 ${DEFAULT_GEMINI_MODEL}）。`;
    } else if (isOverloadOrRateLimit(err)) {
      msg = `⏳ Gemini 免費版與備援模型目前皆達額度上限或高負載（已嘗試：${triedModels.join(' → ')}），請稍候再試或展開下方檢視原始錯誤碼。`;
    } else if (err.httpStatus === 400) {
      msg = `⚠️ 請求參數異常（HTTP 400），請確認輸入內容或更換截圖後再試。`;
    } else {
      msg = `❌ AI 評估失敗：${err.message || '未知錯誤'}`;
    }
  }
  const finalErr = new Error(msg);
  finalErr.httpStatus = err?.httpStatus || 0;
  finalErr.apiStatus = err?.apiStatus || '';
  finalErr.rawMessage = err?.rawMessage || err?.message || '';
  finalErr.technicalDetails = attemptLogs.join('\n');
  return finalErr;
}

/**
 * 執行 AI 智慧行程評估（支援免費版 google_search 自動降級＋YouTube 降級＋新模型順序備援）
 */
export async function evaluateItineraryWithGemini({
  apiKey,
  preferredModel,
  enableSearch = true,
  targetDay,
  targetDateStr,
  targetWeekdayLabel,
  existingDayItems,
  userText,
  userUrl,
  images = [],
  tripTitle,
  familyDesc,
  onProgress
}) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('請先到右上角「⚙️ 設定頁」填入您的 Gemini API Key！');
  }

  const primaryModel = normalizeGeminiModelName(preferredModel);
  const modelQueue = Array.from(new Set([primaryModel, ...FALLBACK_MODELS]));

  const combinedText = `${userText || ''}\n${userUrl || ''}`;
  const youtubeUrls = extractYouTubeUrls(combinedText);

  const buildParts = (useYouTubeFileData, useSearch) => {
    const promptText = buildEvaluatorPrompt({
      targetDay,
      targetDateStr,
      targetWeekdayLabel,
      existingDayItems,
      userText,
      userUrl,
      tripTitle,
      familyDesc,
      youtubeNote:
        youtubeUrls.length > 0
          ? useYouTubeFileData
            ? `已附加公開 YouTube 影片供直接解析：${youtubeUrls.join('、')}，請從影片中擷取推薦景點／餐廳並評估營業與親子自駕建議。`
            : useSearch
              ? `請透過 google_search 查詢以下 YouTube 影片介紹的景點／餐廳與最新營業資訊：${youtubeUrls.join('、')}`
              : `使用者提供了 YouTube 連結（${youtubeUrls.join('、')}），請依內建知識與使用者補充文字／截圖評估景點與親子自駕建議；不確定的營業時間請誠實標註「${UNVERIFIED_LABEL}」。`
          : ''
    });

    const parts = [{ text: promptText }];

    if (useYouTubeFileData && youtubeUrls.length > 0) {
      for (const ytUrl of youtubeUrls.slice(0, 2)) {
        parts.push({
          file_data: {
            file_uri: ytUrl
          }
        });
      }
    }

    for (const img of images) {
      if (img?.base64) {
        parts.push({
          inline_data: {
            mime_type: img.mimeType || 'image/jpeg',
            data: img.base64
          }
        });
      }
    }
    return parts;
  };

  let lastError = null;
  const triedModels = [];
  const attemptLogs = [];
  let youtubeDegraded = false;
  let allowSearchForSession = enableSearch !== false;
  let downgradedNoSearch = false;

  const parseSuccessPayload = (result, model, modelIdx, searchUsed) => {
    const parsed = extractJsonFromAiText(result.fullText);
    const rawPlaces = Array.isArray(parsed?.places) ? parsed.places : [];
    if (rawPlaces.length === 0) {
      const emptyErr = new Error('AI 未從輸入中辨識出具體地點，請補充店名、景點名稱或截圖再試一次');
      emptyErr.isParseEmpty = true;
      throw emptyErr;
    }
    return {
      modelUsed: model,
      usedFallbackModel: modelIdx > 0,
      youtubeDegraded,
      searchUsed,
      downgradedNoSearch,
      overallSummary: String(
        parsed?.overallSummary ||
          (searchUsed
            ? '已完成聯網查核與親子自駕評估，請勾選想加入的地點。'
            : '已完成免費版 AI 評估，建議出發前透過 Google Maps 再次確認當日營業時間。')
      ).trim(),
      places: rawPlaces.map((p, idx) => normalizePlaceItem(p, idx)),
      sources: searchUsed ? result.sources || [] : []
    };
  };

  for (let i = 0; i < modelQueue.length; i++) {
    const model = modelQueue[i];
    triedModels.push(model);

    const tryYouTubeDirect = youtubeUrls.length > 0 && !youtubeDegraded;

    // 階段 A：若啟用聯網查詢，先嘗試帶 google_search
    if (allowSearchForSession) {
      if (onProgress) {
        onProgress(
          i === 0
            ? `✨ 正在以 ${model} 聯網查詢營業時間與評估順路度...`
            : `⚡ 切換備援模型 ${model}（聯網查詢中）...`
        );
      }

      try {
        const result = await callGeminiOnce({
          apiKey: cleanKey,
          model,
          parts: buildParts(tryYouTubeDirect, true),
          useGoogleSearch: true
        });
        return parseSuccessPayload(result, model, i, true);
      } catch (err) {
        if (err?.isParseEmpty) throw err;
        lastError = err;
        attemptLogs.push(formatAttemptLogEntry(model, true, err));

        // 1) 若是免費版 API 無 Search Grounding 額度（429/403/400/RESOURCE_EXHAUSTED）→ 立刻不帶 google_search 重試同一模型！
        if (shouldDowngradeSearch(err)) {
          allowSearchForSession = false;
          downgradedNoSearch = true;
          if (onProgress) {
            onProgress(`ℹ️ 偵測到聯網查詢額度受限（HTTP ${err.httpStatus || 'ERR'}），自動降級為免費版純模型評估（${model}）...`);
          }
          try {
            const noSearchRes = await callGeminiOnce({
              apiKey: cleanKey,
              model,
              parts: buildParts(false, false),
              useGoogleSearch: false
            });
            if (tryYouTubeDirect) youtubeDegraded = true;
            return parseSuccessPayload(noSearchRes, model, i, false);
          } catch (errNoSearch) {
            if (errNoSearch?.isParseEmpty) throw errNoSearch;
            lastError = errNoSearch;
            attemptLogs.push(formatAttemptLogEntry(model, false, errNoSearch));
            if (isOverloadOrRateLimit(errNoSearch) || errNoSearch.httpStatus === 404) {
              continue;
            }
            throw buildFinalGeminiError(errNoSearch, triedModels, attemptLogs);
          }
        }

        // 2) 503 / 404 → 換下一個備援模型
        if (isOverloadOrRateLimit(err) || err.httpStatus === 404) {
          continue;
        }
        throw buildFinalGeminiError(err, triedModels, attemptLogs);
      }
    }

    // 階段 B：純模型模式（使用者手動關閉聯網，或前一個模型已觸發聯網自動降級）
    if (onProgress) {
      onProgress(
        i === 0
          ? `✨ 正在以 ${model}（免費版純模型模式）評估景點與順路度...`
          : `⚡ 自動切換備援模型 ${model}（純模型模式）重試中...`
      );
    }

    try {
      const result = await callGeminiOnce({
        apiKey: cleanKey,
        model,
        parts: buildParts(tryYouTubeDirect, false),
        useGoogleSearch: false
      });
      return parseSuccessPayload(result, model, i, false);
    } catch (err) {
      if (err?.isParseEmpty) throw err;
      lastError = err;
      attemptLogs.push(formatAttemptLogEntry(model, false, err));

      // 若是 YouTube file_data 導致 400，改純文字重試一次同一模型
      if (tryYouTubeDirect && err.httpStatus === 400) {
        youtubeDegraded = true;
        try {
          const retryRes = await callGeminiOnce({
            apiKey: cleanKey,
            model,
            parts: buildParts(false, false),
            useGoogleSearch: false
          });
          return parseSuccessPayload(retryRes, model, i, false);
        } catch (errYt) {
          if (errYt?.isParseEmpty) throw errYt;
          lastError = errYt;
          attemptLogs.push(formatAttemptLogEntry(model, false, errYt));
          if (isOverloadOrRateLimit(errYt) || errYt.httpStatus === 404) continue;
          throw buildFinalGeminiError(errYt, triedModels, attemptLogs);
        }
      }

      if (isOverloadOrRateLimit(err) || err.httpStatus === 404) {
        continue;
      }
      throw buildFinalGeminiError(err, triedModels, attemptLogs);
    }
  }

  throw buildFinalGeminiError(lastError, triedModels, attemptLogs);
}

/**
 * 將評估通過的地點轉換為 CREM Go! 正式行程或預排方案項目（保留營業警示燈號與營業細項供大表＆抽屜顯示）
 */
export function buildItineraryPayloadFromAiPlace(place, dayNum, customTime) {
  const noteParts = [
    place.notes || '',
    `營業：${place.businessHours}｜公休：${place.closedDays}`,
    `最後入場/L.O.：${place.lastOrderOrEntry}｜預約：${place.reservationRequired}`,
    place.stayDuration ? `建議停留：${place.stayDuration}` : '',
    place.familyAssessment?.strollerAndKids ? `親子：${place.familyAssessment.strollerAndKids}` : '',
    place.familyAssessment?.routeSmoothness ? `順路度：${place.familyAssessment.routeSmoothness}` : ''
  ].filter(Boolean);

  return {
    day: Number(dayNum) || 1,
    time: customTime || place.suggestedTime || '14:00',
    title: place.name,
    category: place.category || '親子景點',
    address: place.address === UNVERIFIED_LABEL ? '' : place.address,
    mapCode: place.mapCode || '',
    parking: place.familyAssessment?.parking === UNVERIFIED_LABEL ? '' : (place.familyAssessment?.parking || ''),
    notes: noteParts.join(' ｜ '),
    aiStatus: place.status || 'ok',
    statusReason: place.statusReason || '',
    businessHours: place.businessHours || '',
    closedDays: place.closedDays || '',
    lastOrderOrEntry: place.lastOrderOrEntry || '',
    reservationRequired: place.reservationRequired || '',
    tags: {
      nursingRoom: !!place.familyTags?.nursingRoom,
      hotWater70: !!place.familyTags?.hotWater70,
      diaperTable: !!place.familyTags?.diaperTable,
      cleanToilet: !!place.familyTags?.cleanToilet,
      strollerFriendly: !!place.familyTags?.strollerFriendly
    }
  };
}

/**
 * ✨ AI 查詢河口湖／富士山最新櫻花開花與滿開預報（新模型順序＋免費版 google_search 自動降級）
 */
export async function fetchSakuraForecastWithGemini({
  apiKey,
  preferredModel,
  enableSearch = true,
  tripStartDate = '',
  tripEndDate = '',
  onProgress
}) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('請先到右上角「設定」填入您的 Gemini API Key！');
  }

  const primaryModel = normalizeGeminiModelName(preferredModel);
  const modelQueue = Array.from(new Set([primaryModel, ...FALLBACK_MODELS]));
  const targetYear = (tripStartDate && tripStartDate.slice(0, 4)) || String(new Date().getFullYear());

  const makeSakuraPrompt = (useSearch) => `${
    useSearch
      ? `請使用 Google 搜尋查詢 ${targetYear} 年 3 月下旬最新的日本賞櫻開花預測與即時花況，重點鎖定以下 3 區（參考日本氣象株式會社 JMC、Weathernews、tenki.jp、Weathermap、Walkerplus）：
1. 神奈川南足柄「一ノ堰ハラネ／春木径・幸せ道」（春めき桜，早開品種，評估 3/21 是否值得繞路）
2. 橫濱「根岸森林公園、カップヌードルミュージアムパーク（新港パーク）、汽車道＆さくら通り」（染井吉野櫻，評估 3/24 與 3/26 花況）
3. 靜岡御殿場「秩父宮記念公園」（枝垂櫻，評估 3/24 若花期偏早是否值得加碼）`
      : `請依據歷年日本氣象廳與各地賞櫻紀錄，為 ${targetYear} 年 3 月下旬整理以下 3 區的櫻花常年花期預估與親子避人潮建議（並註明目前為未即時聯網推估，出發前請核對日本氣象網站）：
1. 南足柄「一ノ堰ハラネ／春木径・幸せ道」（春めき桜，3 月中下旬）
2. 橫濱「根岸森林公園、カップヌードルミュージアムパーク（新港パーク）、汽車道」（染井吉野櫻，3 月下旬）
3. 御殿場「秩父宮記念公園」（枝垂櫻，3 月下旬～4 月上旬）`
  }

使用者預計旅遊日期：${tripStartDate || '2027-03-20'} ～ ${tripEndDate || '2027-03-27'}

請嚴格只回傳一個 \`\`\`json ... \`\`\` 區塊（繁體中文），包含以下欄位：
{
  "year": "${targetYear}",
  "bloomDate": "橫濱染井吉野預測開花日（與南足柄春めき櫻見頃備註）",
  "fullBloomDate": "橫濱預測滿開期（例如：3 月 26 日 ～ 4 月 1 日）",
  "currentStatus": "目前最新花況或預測趨勢一句話摘要（含 3/21 南足柄是否建議繞行）",
  "tripMatchAdvice": "對照 3/21 南足柄、3/24 根岸森林公園、3/26 根岸備案＋新港パーク摩天輪櫻花（17:50 日落）的親子建議",
  "spots": [
    { "name": "南足柄・一ノ堰ハラネ／春木径（春めき桜）", "estimate": "3/21 預估花況與是否繞行建議" },
    { "name": "橫濱・根岸森林公園（染井吉野）", "estimate": "3/24 與 3/26 預估花況與 10:00 前停車／計程車提醒" },
    { "name": "橫濱・新港パーク＆汽車道（櫻花＋摩天輪）", "estimate": "3/26 傍晚 17:50 黃金時刻花況預估" },
    { "name": "御殿場・秩父宮記念公園（枝垂櫻加碼）", "estimate": "3/24 若花期偏早是否建議順路加碼" }
  ]
}`;

  let lastError = null;
  const triedModels = [];
  const attemptLogs = [];
  let allowSearchForSession = enableSearch !== false;
  let downgradedNoSearch = false;

  const parseSakuraPayload = (result, model, modelIdx, searchUsed) => {
    const parsed = extractJsonFromAiText(result.fullText);
    return {
      year: String(parsed?.year || targetYear),
      bloomDate: String(parsed?.bloomDate || '常年約 4 月上旬開花（請以日本氣象網站最新公告為準）'),
      fullBloomDate: String(parsed?.fullBloomDate || '常年約 4 月上旬～中旬滿開'),
      currentStatus: String(
        parsed?.currentStatus || (searchUsed ? '已完成最新聯網查詢' : '已依歷年河口湖花期整理預估（未即時聯網）')
      ),
      tripMatchAdvice: String(parsed?.tripMatchAdvice || ''),
      spots: Array.isArray(parsed?.spots) ? parsed.spots.slice(0, 5) : [],
      sources: searchUsed ? result.sources || [] : [],
      modelUsed: model,
      usedFallbackModel: modelIdx > 0,
      searchUsed,
      downgradedNoSearch,
      updatedAt: new Date().toISOString()
    };
  };

  for (let i = 0; i < modelQueue.length; i++) {
    const model = modelQueue[i];
    triedModels.push(model);

    if (allowSearchForSession) {
      if (onProgress) {
        onProgress(
          i === 0
            ? `正在以 ${model} 聯網查詢河口湖最新櫻花開花與滿開預報...`
            : `切換備援模型 ${model}（聯網查詢櫻花預報中）...`
        );
      }
      try {
        const result = await callGeminiOnce({
          apiKey: cleanKey,
          model,
          parts: [{ text: makeSakuraPrompt(true) }],
          useGoogleSearch: true
        });
        return parseSakuraPayload(result, model, i, true);
      } catch (err) {
        lastError = err;
        attemptLogs.push(formatAttemptLogEntry(model, true, err));

        // 免費版無 Search Grounding 額度 → 立刻不帶 google_search 重試同一模型
        if (shouldDowngradeSearch(err)) {
          allowSearchForSession = false;
          downgradedNoSearch = true;
          if (onProgress) {
            onProgress(`ℹ️ 聯網額度受限（HTTP ${err.httpStatus || 'ERR'}），自動降級為免費版 AI 模式查詢（${model}）...`);
          }
          try {
            const resNoSearch = await callGeminiOnce({
              apiKey: cleanKey,
              model,
              parts: [{ text: makeSakuraPrompt(false) }],
              useGoogleSearch: false
            });
            return parseSakuraPayload(resNoSearch, model, i, false);
          } catch (err2) {
            lastError = err2;
            attemptLogs.push(formatAttemptLogEntry(model, false, err2));
            if (isOverloadOrRateLimit(err2) || err2.httpStatus === 404) continue;
            throw buildFinalGeminiError(err2, triedModels, attemptLogs);
          }
        }

        if (isOverloadOrRateLimit(err) || err.httpStatus === 404) continue;
        throw buildFinalGeminiError(err, triedModels, attemptLogs);
      }
    }

    // 純模型模式
    if (onProgress) {
      onProgress(
        i === 0
          ? `正在以 ${model}（免費版純模型模式）整理河口湖櫻花預報...`
          : `切換備援模型 ${model}（純模型模式）重試中...`
      );
    }
    try {
      const result = await callGeminiOnce({
        apiKey: cleanKey,
        model,
        parts: [{ text: makeSakuraPrompt(false) }],
        useGoogleSearch: false
      });
      return parseSakuraPayload(result, model, i, false);
    } catch (err) {
      lastError = err;
      attemptLogs.push(formatAttemptLogEntry(model, false, err));
      if (isOverloadOrRateLimit(err) || err.httpStatus === 404) continue;
      throw buildFinalGeminiError(err, triedModels, attemptLogs);
    }
  }

  throw buildFinalGeminiError(lastError, triedModels, attemptLogs);
}
