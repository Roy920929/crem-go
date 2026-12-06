/**
 * CREM Go! — Main Application Controller (Pure Vanilla JS ES Module)
 * 5 Core Modules + Global SOS + Open-Meteo Live Weather + Leaflet Map + Smart Packing + Firebase LWW Sync
 */

import {
  AIRPORT_ROUTES,
  DRIVING_AND_FAMILY_TIPS,
  FAMILY_TAGS,
  FINGER_CARDS,
  HOTEL_FACILITY_DEFS,
  MAP_CATEGORIES,
  PACKING_CATEGORIES,
  RESTAURANT_TAGS,
  computeSmartPackingSuggestions,
  createDemoState,
  createEmptyState,
  generateId,
  loadLocalState,
  nowIso,
  saveLocalState
} from './data.js';

import { FUJI_SPOTS, fetchSpotWeather, getSeasonalReminder } from './weather.js';

import {
  CloudSyncManager,
  downloadStateJsonFile,
  exportStateAsJsonString,
  parseImportedStateJson
} from './sync.js';

/* ==========================================================================
   App Runtime State
   ========================================================================== */
let state = loadLocalState();

const ui = {
  activeTab: 'itinerary',
  selectedDay: 1,
  selectedWeatherSpot: 'kawaguchiko',
  weatherData: null,
  weatherLoading: false,
  weatherError: null,
  carRentalExpanded: true,

  // Map state
  mapCategory: 'all',
  sosMode: false,
  pinDropMode: false,
  selectedPinId: null,
  leafletMap: null,
  leafletMarkers: new Map(),

  // Food & Shop state
  activeRestTag: 'all',
  onlyFavoriteRest: false,

  // Packing state
  activePackingCat: 'all',

  // Sync status
  syncStatus: { status: 'local', detail: '純本機模式' }
};

/* ==========================================================================
   Cloud Sync Manager
   ========================================================================== */
const syncManager = new CloudSyncManager({
  getState: () => state,
  onRemoteMerged: (mergedState) => {
    state = mergedState;
    saveLocalState(state);
    renderAll();
    showToast('☁️ 已自動合併另一支裝置的最新編輯');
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
  const badge = document.getElementById('smartSuggestBadge');
  if (!badge) return;
  if (suggestions.length > 0) {
    badge.textContent = String(suggestions.length);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

function switchTab(tabName) {
  ui.activeTab = tabName;
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.dataset.tab === tabName);
  });
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  if (tabName === 'map') {
    ensureLeafletMap();
    setTimeout(() => {
      if (ui.leafletMap) {
        ui.leafletMap.invalidateSize();
        syncMapMarkers(true);
      }
    }, 120);
  }
}

function activateGlobalSos() {
  ui.sosMode = true;
  ui.mapCategory = 'all';
  ui.pinDropMode = false;
  switchTab('map');
  renderMapSidebar();
  renderMapFloatingBar();
  syncMapMarkers(true);
  showToast('🆘 已篩選高亮所有育嬰室、70°C 熱水、尿布台與乾淨廁所據點！');
}

/* ==========================================================================
   Weather Loader
   ========================================================================== */
async function loadWeather(spotId = ui.selectedWeatherSpot, forceToast = false) {
  ui.selectedWeatherSpot = spotId;
  ui.weatherLoading = true;
  ui.weatherError = null;
  renderItineraryTab();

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
  renderItineraryTab();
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

function renderItineraryTab() {
  const root = document.getElementById('itineraryRoot');
  if (!root) return;

  const totalDays = getTripTotalDays();
  if (ui.selectedDay > totalDays) ui.selectedDay = totalDays;

  const alerts = getPreTripAlerts();
  const car = state.tripInfo.carRental;
  const seasonal = getSeasonalReminder(state.tripInfo.startDate);

  const dayItems = (state.itinerary || [])
    .filter((i) => !i.deleted && Number(i.day) === ui.selectedDay)
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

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

  // Car Rental Collapsible Card
  const carHtml = `
    <div class="card">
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
    </div>
  `;

  // Day Selector Pills
  const dayTabsHtml = Array.from({ length: totalDays }, (_, i) => i + 1)
    .map(
      (d) => `
      <button type="button" class="day-tab-btn ${ui.selectedDay === d ? 'active' : ''}" data-select-day="${d}">
        <span class="day-tab-num">Day ${d}</span>
        <span class="day-tab-date">${esc(formatDayDate(d) || `第 ${d} 天`)}</span>
      </button>
    `
    )
    .join('');

  // Itinerary List HTML
  const itinCardsHtml =
    dayItems.length === 0
      ? `
      <div class="card card-cream" style="text-align:center;padding:28px 16px;">
        <div style="font-size:34px;margin-bottom:6px;">🗺️</div>
        <div style="font-weight:800;margin-bottom:4px;">Day ${ui.selectedDay} 還沒有安排行程</div>
        <p class="card-subtitle" style="margin-bottom:14px;">點擊下方按鈕新增富士山景點、親子餐廳或休息站補給！</p>
        <button type="button" class="btn btn-primary" data-add-itin-day="${ui.selectedDay}">＋ 新增 Day ${ui.selectedDay} 行程</button>
      </div>
    `
      : dayItems
          .map((item) => {
            const activeTags = FAMILY_TAGS.filter((t) => item.tags?.[t.key]);
            return `
          <article class="itin-card ${item.visited ? 'visited' : ''}">
            <div class="itin-top">
              <div class="itin-time-col">
                <span class="itin-time-pill">${esc(item.time || '--:--')}</span>
                <span class="badge badge-cream">${esc(item.category || '行程')}</span>
              </div>
              <button type="button" class="check-circle ${item.visited ? 'checked' : ''}" data-toggle-visited="${esc(item.id)}" title="標記已造訪">✓</button>
            </div>

            <h4 class="itin-title">${esc(item.title)}</h4>
            ${item.address ? `<div style="font-size:12.5px;color:var(--text-sub);margin-bottom:6px;">📍 ${esc(item.address)}</div>` : ''}
            ${item.parking ? `<div style="font-size:12.8px;color:var(--text-main);margin-bottom:6px;">🅿️ <strong>停車：</strong>${esc(item.parking)}</div>` : ''}
            ${item.notes ? `<p style="margin:0 0 8px;font-size:13px;color:var(--text-sub);">${esc(item.notes)}</p>` : ''}

            ${
              activeTags.length > 0
                ? `<div class="pill-row" style="margin-bottom:8px;">
                    ${activeTags.map((t) => `<span class="badge badge-sage">${t.icon} ${t.label}</span>`).join('')}
                   </div>`
                : ''
            }

            <div class="itin-actions">
              <div class="mapcode-box">
                <span class="mapcode-label">MapCode</span>
                <span class="mapcode-val">${esc(item.mapCode || '未設定')}</span>
                ${
                  item.mapCode
                    ? `<button type="button" class="btn btn-xs btn-primary" data-copy="${esc(item.mapCode)}" data-copy-label="MapCode">複製</button>`
                    : ''
                }
                <button type="button" class="btn btn-xs btn-ghost" data-quick-mapcode="itinerary" data-item-id="${esc(item.id)}" title="校正編輯 MapCode">✏️</button>
              </div>

              <a class="btn btn-xs btn-sage" href="${esc(getGoogleMapsUrl(item))}" target="_blank" rel="noopener">🧭 Google 導航</a>
              <button type="button" class="btn btn-xs btn-cream" data-edit-itin="${esc(item.id)}">編輯</button>
              <button type="button" class="btn btn-xs btn-ghost" data-del-itin="${esc(item.id)}">刪除</button>
            </div>
          </article>
        `;
          })
          .join('');

  root.innerHTML = `
    <div class="fold-grid">
      <div class="fold-col">
        ${alertHtml}

        <!-- Live Mt. Fuji Weather Card -->
        <div class="card">
          <div class="card-header" style="margin-bottom:8px;">
            <div>
              <h3 class="card-title">🌤️ 富士山即時天氣＆穿衣建議</h3>
              <p class="card-subtitle">Open-Meteo 7 天預報・自動推算露臉機率</p>
            </div>
            <button type="button" class="btn btn-xs btn-cream" id="refreshWeatherBtn">🔄 更新</button>
          </div>
          <div class="scroll-pills">${spotPills}</div>
          ${weatherBodyHtml}
          ${seasonalHtml}
        </div>

        ${carHtml}
      </div>

      <div class="fold-col">
        <div class="card" style="padding:14px;">
          <div class="section-bar" style="margin-bottom:10px;">
            <div>
              <h3 class="card-title">🗓️ 每日自駕行程</h3>
              <p class="card-subtitle">Day ${ui.selectedDay} 已造訪 ${visitedCount} / ${dayItems.length} 站・點擊圓圈打勾</p>
            </div>
            <button type="button" class="btn btn-sm btn-primary" data-add-itin-day="${ui.selectedDay}">＋ 新增行程</button>
          </div>
          <div class="scroll-pills">
            ${dayTabsHtml}
            <button type="button" class="day-tab-btn" id="addExtraDayBtn" style="border-style:dashed;">
              <span class="day-tab-num">＋</span>
              <span class="day-tab-date">加一天</span>
            </button>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          ${itinCardsHtml}
        </div>
      </div>
    </div>
  `;

  // Bind Tab 1 Events
  root.querySelectorAll('[data-jump-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      const tab = el.dataset.jumpTab;
      const scrollId = el.dataset.jumpId;
      switchTab(tab);
      setTimeout(() => {
        const target = document.getElementById(scrollId);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    });
  });

  root.querySelectorAll('[data-weather-spot]').forEach((btn) => {
    btn.addEventListener('click', () => loadWeather(btn.dataset.weatherSpot, false));
  });

  root.querySelector('#refreshWeatherBtn')?.addEventListener('click', () => loadWeather(ui.selectedWeatherSpot, true));
  root.querySelector('#retryWeatherBtn')?.addEventListener('click', () => loadWeather(ui.selectedWeatherSpot, true));

  root.querySelector('#toggleCarRentalBtn')?.addEventListener('click', () => {
    ui.carRentalExpanded = !ui.carRentalExpanded;
    renderItineraryTab();
  });
  root.querySelector('#editCarRentalBtn')?.addEventListener('click', () => openCarRentalModal());

  root.querySelectorAll('[data-select-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.selectedDay = Number(btn.dataset.selectDay);
      renderItineraryTab();
    });
  });

  root.querySelector('#addExtraDayBtn')?.addEventListener('click', () => {
    const newDay = totalDays + 1;
    // 延伸結束日期 1 天
    if (state.tripInfo.startDate) {
      const d = new Date(`${state.tripInfo.startDate}T00:00:00`);
      d.setDate(d.getDate() + newDay - 1);
      state.tripInfo.endDate = d.toISOString().slice(0, 10);
      state.tripInfo.updatedAt = nowIso();
    }
    ui.selectedDay = newDay;
    commitState(true);
    showToast(`已新增 Day ${newDay}`);
  });

  root.querySelectorAll('[data-add-itin-day]').forEach((btn) => {
    btn.addEventListener('click', () => openItineraryModal(null, Number(btn.dataset.addItinDay)));
  });

  root.querySelectorAll('[data-toggle-visited]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.itinerary.find((i) => i.id === btn.dataset.toggleVisited);
      if (item) {
        item.visited = !item.visited;
        item.updatedAt = nowIso();
        commitState(true);
        showToast(item.visited ? `✅ 已造訪「${item.title}」` : `已取消造訪標記`);
      }
    });
  });

  root.querySelectorAll('[data-edit-itin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.itinerary.find((i) => i.id === btn.dataset.editItin);
      if (item) openItineraryModal(item);
    });
  });

  root.querySelectorAll('[data-del-itin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.itinerary.find((i) => i.id === btn.dataset.delItin);
      if (item && confirm(`確定要刪除行程「${item.title}」嗎？`)) {
        item.deleted = true;
        item.updatedAt = nowIso();
        commitState(true);
        showToast('已刪除行程');
      }
    });
  });

  bindCommonCopyAndMapcode(root);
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

      <div style="display:flex;flex-direction:column;gap:10px;max-height:540px;overflow-y:auto;padding-right:2px;">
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
              <h3 class="card-title">🚗 機場接送預約與提醒管家</h3>
              <p class="card-subtitle">未預約會自動顯示於「行程」頁頂部提醒橫幅</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${renderTransferCard('outbound', '去程接送（台灣住家 → 機場）', tr.outbound)}
            ${renderTransferCard('return', '回程接送（機場 → 台灣住家）', tr.return)}
          </div>
        </div>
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

                  return `
              <article class="card" id="hotelCard_${esc(h.id)}">
                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
                  <div>
                    <span class="badge badge-coral">${esc(h.nights || '住宿')}</span>
                    <h4 style="margin:6px 0 2px;font-size:17px;font-weight:900;">${esc(h.name)}</h4>
                    ${h.jpName ? `<div style="font-size:12.5px;color:var(--text-sub);">${esc(h.jpName)}</div>` : ''}
                  </div>
                  <div style="display:flex;gap:5px;">
                    <button type="button" class="btn btn-xs btn-cream" data-edit-hotel="${esc(h.id)}">編輯</button>
                    <button type="button" class="btn btn-xs btn-ghost" data-del-hotel="${esc(h.id)}">刪除</button>
                  </div>
                </div>

                ${cancelBadge ? `<div style="margin-top:8px;">${cancelBadge}</div>` : ''}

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
      showToast(chk.checked ? '✅ 已標記機場接送「完成預約」' : '⏰ 已標記為待預約，將於行程頁頂部提醒');
    });
  });

  root.querySelectorAll('[data-edit-transfer]').forEach((btn) => {
    btn.addEventListener('click', () => openTransferModal(btn.dataset.editTransfer));
  });

  root.querySelector('#addHotelBtn')?.addEventListener('click', () => openHotelModal(null));

  root.querySelectorAll('[data-edit-hotel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const h = state.accommodation.find((x) => x.id === btn.dataset.editHotel);
      if (h) openHotelModal(h);
    });
  });

  root.querySelectorAll('[data-del-hotel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const h = state.accommodation.find((x) => x.id === btn.dataset.delHotel);
      if (h && confirm(`確定要刪除住宿「${h.name}」嗎？`)) {
        h.deleted = true;
        h.updatedAt = nowIso();
        commitState(true);
        showToast('已刪除住宿');
      }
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
                      ${(r.tags || []).map((t) => `<span class="badge badge-sage">✓ ${esc(t)}</span>`).join('')}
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

          <div>
            ${
              filteredPacking.length === 0
                ? `<div style="text-align:center;padding:18px;color:var(--text-sub);font-size:13px;">此分類目前沒有行李項目。</div>`
                : filteredPacking
                    .map(
                      (p) => `
                  <div class="packing-row ${p.checked ? 'checked' : ''}">
                    <label class="packing-label">
                      <input type="checkbox" data-toggle-pack="${esc(p.id)}" ${p.checked ? 'checked' : ''} />
                      <span class="packing-text">${esc(p.text)}</span>
                      <span class="badge badge-cream" style="margin-left:auto;font-size:10.5px;">${catLabelMap[p.category] || '共同'}</span>
                    </label>
                    <button type="button" class="btn btn-xs btn-ghost" data-del-pack="${esc(p.id)}" title="刪除">✕</button>
                  </div>
                `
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

  root.querySelectorAll('[data-del-pack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = state.packingList.find((x) => x.id === btn.dataset.delPack);
      if (p) {
        p.deleted = true;
        p.updatedAt = nowIso();
        commitState(true);
      }
    });
  });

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
    </form>
  `,
    (body) => {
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
    </form>
  `,
    (body) => {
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
    </form>
  `,
    (body) => {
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
        if (existing) {
          Object.assign(existing, payload);
        } else {
          state.accommodation.push({
            id: generateId('hotel'),
            ...payload,
            facilities: h.facilities,
            deleted: false
          });
        }
        commitState(true);
        closeModal();
        showToast(existing ? '✅ 住宿資料已更新' : '🏨 已新增住宿');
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
function openSettingsModal() {
  const cfg = syncManager.loadConfig();
  const cfgJsonText = cfg.firebaseConfig ? JSON.stringify(cfg.firebaseConfig, null, 2) : '';

  openModal(
    '⚙️ CREM Go! 雲端同步與備份設定',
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
        if (confirm('確定要清空所有示範行程、地標與飯店，從空白開始規劃新旅程嗎？')) {
          state = createEmptyState();
          ui.selectedDay = 1;
          commitState(true);
          if (ui.leafletMap) syncMapMarkers(false);
          closeModal();
          showToast('✨ 已清空範例！歡迎開始規劃您的專屬旅程');
        }
      });

      body.querySelector('#reloadDemoBtn').addEventListener('click', () => {
        if (confirm('確定要重新載入「富士山 5 天 4 夜親子自駕」示範資料嗎？目前資料將被覆蓋。')) {
          state = createDemoState();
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
  renderItineraryTab();
  renderMapFloatingBar();
  renderMapSidebar();
  renderFlightHotelTab();
  renderFoodShopTab();
  renderPrepareTab();
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service Worker 註冊失敗:', err);
    });
  }
}

function initApp() {
  // Bottom Nav Tabs
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Global SOS Emergency Button
  document.getElementById('globalSosBtn')?.addEventListener('click', activateGlobalSos);

  // Settings & Brand Edit
  document.getElementById('openSettingsBtn')?.addEventListener('click', openSettingsModal);
  document.getElementById('brandEditTrigger')?.addEventListener('click', openTripInfoModal);

  // Modal & Big Card Close Handlers
  document.getElementById('modalCloseBtn')?.addEventListener('click', closeModal);
  document.getElementById('modalBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') closeModal();
  });
  document.getElementById('bigCardCloseBtn')?.addEventListener('click', closeBigCard);

  // Keyboard Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      closeBigCard();
    }
  });

  renderAll();
  registerServiceWorker();
  syncManager.initIfConfigured();
  loadWeather(ui.selectedWeatherSpot, false);
}

document.addEventListener('DOMContentLoaded', initApp);
