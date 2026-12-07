/**
 * CREM Go! — Google 日曆自動同步模組（Google Apps Script 橋接＋免設定手動備用連結）
 * - 嚴禁寫死任何網址或暗號：由使用者於「設定頁」輸入並存本機與 Firestore 同步房間
 * - 透過 Content-Type: text/plain;charset=utf-8 送出 POST，完全避開 CORS 預檢（Preflight）
 * - 自動保存回傳的 eventId，後續編輯或刪除對應更新／移除同一筆日曆事件
 */

import { nowIso } from './data.js';

/**
 * 從各式日期／時間字串解析出標準 { date: 'YYYY-MM-DD', time: 'HH:mm' | '' }
 */
export function parseDateTimeField(rawStr) {
  const s = String(rawStr || '').trim();
  if (!s) return { date: '', time: '' };

  const dateMatch = s.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  const timeMatch = s.match(/(?:[T\s]|^)(\d{1,2}):(\d{2})/);

  let date = '';
  if (dateMatch) {
    const y = dateMatch[1];
    const m = dateMatch[2].padStart(2, '0');
    const d = dateMatch[3].padStart(2, '0');
    date = `${y}-${m}-${d}`;
  }

  let time = '';
  if (timeMatch) {
    const hh = String(Math.min(23, Math.max(0, Number(timeMatch[1])))).padStart(2, '0');
    const mm = String(Math.min(59, Math.max(0, Number(timeMatch[2])))).padStart(2, '0');
    time = `${hh}:${mm}`;
  }

  return { date, time };
}

function addOneDayYmd(ymd) {
  const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1);
  const y = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}${mo}${d}`;
}

function addMinutesToYmdHm(ymd, hm, addMinutes = 60) {
  const dm = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const tm = String(hm || '').match(/^(\d{2}):(\d{2})$/);
  if (!dm || !tm) return '';
  const dt = new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), Number(tm[1]), Number(tm[2]) + addMinutes);
  const y = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const h = String(dt.getHours()).padStart(2, '0');
  const mi = String(dt.getMinutes()).padStart(2, '0');
  return `${y}${mo}${d}T${h}${mi}00`;
}

/**
 * 免設定備用方案：產生可直接開啟 Google 日曆新增事件頁的標準連結
 */
export function buildManualGoogleCalendarUrl({ title, date, time = '', description = '', location = '' }) {
  const params = new URLSearchParams();
  params.set('action', 'TEMPLATE');
  params.set('text', title || 'CREM Go! 旅遊提醒');

  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const compactDate = date.replace(/-/g, '');
    if (time && /^\d{2}:\d{2}$/.test(time)) {
      const startStamp = `${compactDate}T${time.replace(':', '')}00`;
      const endStamp = addMinutesToYmdHm(date, time, 60) || startStamp;
      params.set('dates', `${startStamp}/${endStamp}`);
    } else {
      const nextDay = addOneDayYmd(date) || compactDate;
      params.set('dates', `${compactDate}/${nextDay}`);
    }
  }

  if (description) params.set('details', description);
  if (location) params.set('location', location);

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * 呼叫使用者自訂的 Google Apps Script Web App（使用 text/plain 避開 CORS 預檢）
 */
export async function postCalendarBridge(calendarUrl, payload) {
  const url = String(calendarUrl || '').trim();
  if (!url) {
    throw new Error('尚未設定 Google 日曆同步網址');
  }
  if (!/^https?:\/\//i.test(url)) {
    throw new Error('日曆同步網址格式不正確（須為 https:// 開頭）');
  }

  let resp;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    throw new Error(`無法連線至 Apps Script（請確認網路與部署權限設為「所有人」）：${err.message || '網路異常'}`);
  }

  const rawText = await resp.text();
  if (!resp.ok) {
    throw new Error(`Apps Script 回傳錯誤 HTTP ${resp.status}`);
  }

  let data = null;
  try {
    data = JSON.parse(rawText);
  } catch {
    if (rawText.includes('accounts.google.com') || rawText.includes('<html')) {
      throw new Error('Apps Script 回傳了登入頁面，請將 Web App 部署權限改為「所有人（Anyone）」');
    }
    throw new Error('Apps Script 回傳格式非 JSON，請檢查 doPost 程式碼');
  }

  if (data && data.ok === false) {
    throw new Error(data.error || data.message || 'Apps Script 拒絕請求（請確認同步暗號 Token 是否相符）');
  }

  return data || { ok: true };
}

/**
 * 測試 Google Apps Script 日曆橋接連線
 */
export async function testCalendarConnection(calendarUrl, calendarToken = '') {
  const todayStr = new Date().toISOString().slice(0, 10);
  const res = await postCalendarBridge(calendarUrl, {
    token: String(calendarToken || '').trim(),
    action: 'ping',
    eventId: '',
    title: 'CREM Go! 日曆同步連線測試',
    date: todayStr,
    time: '',
    description: '由 CREM Go! 設定頁發出的連線測試'
  });
  return {
    ok: true,
    message: res?.message || '✅ 連線成功！Apps Script 已正常回應，訂房／租車日期將自動同步至 Google 日曆。',
    raw: res
  };
}

/**
 * 組合「訂房管家」可同步的日曆事件清單（免費取消期限、入住、退房）
 */
export function buildHotelCalendarSlots(hotel) {
  if (!hotel) return [];
  const baseDescLines = [
    hotel.jpName ? `飯店日文名：${hotel.jpName}` : '',
    hotel.bookingRef ? `訂房編號：${hotel.bookingRef}` : '',
    hotel.phone ? `電話：${hotel.phone}` : '',
    hotel.address ? `地址：${hotel.address}` : '',
    hotel.mapCode ? `MapCode：${hotel.mapCode}` : ''
  ].filter(Boolean);
  const baseDesc = baseDescLines.join('\n');

  const checkInParsed = parseDateTimeField(hotel.checkIn);
  const checkOutParsed = parseDateTimeField(hotel.checkOut);
  const cancelParsed = parseDateTimeField(hotel.freeCancelDate);

  return [
    {
      slotKey: 'freeCancel',
      label: '免費取消期限',
      title: `⚠️ [免費取消截止] ${hotel.name}`,
      date: cancelParsed.date,
      time: cancelParsed.time || '09:00',
      description: `提醒：今天是「${hotel.name}」的免費取消截止日！\n${baseDesc}`,
      location: hotel.address || hotel.jpName || hotel.name
    },
    {
      slotKey: 'checkIn',
      label: '入住',
      title: `🏨 [入住] ${hotel.name}`,
      date: checkInParsed.date,
      time: checkInParsed.time || '15:00',
      description: `入住時間：${hotel.checkIn || '15:00'}\n${baseDesc}`,
      location: hotel.address || hotel.jpName || hotel.name
    },
    {
      slotKey: 'checkOut',
      label: '退房',
      title: `🧳 [退房] ${hotel.name}`,
      date: checkOutParsed.date,
      time: checkOutParsed.time || '10:00',
      description: `退房時間：${hotel.checkOut || '10:00'}\n${baseDesc}`,
      location: hotel.address || hotel.jpName || hotel.name
    }
  ];
}

/**
 * 組合「租車資訊」可同步的日曆事件清單（免費取消期限、取車、還車）
 */
export function buildCarRentalCalendarSlots(car) {
  if (!car) return [];
  const baseDesc = [
    car.company ? `租車公司：${car.company}` : '',
    car.carModel ? `車款：${car.carModel}` : '',
    car.bookingRef ? `預約編號：${car.bookingRef}` : '',
    car.fuelType ? `油種：${car.fuelType}` : '',
    car.childSeatDetail ? `汽座：${car.childSeatDetail}` : '',
    car.emergencyPhone ? `緊急救援：${car.emergencyPhone}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  const cancelParsed = parseDateTimeField(car.freeCancelDate);
  const pickupParsed = parseDateTimeField(car.pickupTime);
  const returnParsed = parseDateTimeField(car.returnTime);

  return [
    {
      slotKey: 'freeCancel',
      label: '租車免費取消',
      title: `⚠️ [租車免費取消截止] ${car.company || '日本租車'}`,
      date: cancelParsed.date,
      time: cancelParsed.time || '09:00',
      description: `提醒：租車免費取消截止日！\n${baseDesc}`,
      location: car.pickupBranch || ''
    },
    {
      slotKey: 'pickup',
      label: '取車',
      title: `🚗 [取車] ${car.company || '日本租車'}`,
      date: pickupParsed.date,
      time: pickupParsed.time || '10:00',
      description: `取車門市：${car.pickupBranch || '—'}\n${baseDesc}`,
      location: car.pickupBranch || ''
    },
    {
      slotKey: 'return',
      label: '還車',
      title: `⛽ [加滿油還車] ${car.company || '日本租車'}`,
      date: returnParsed.date,
      time: returnParsed.time || '15:00',
      description: `還車門市：${car.returnBranch || '—'}\n提醒：記得加滿 Regular 紅槍汽油並留收據！\n${baseDesc}`,
      location: car.returnBranch || ''
    }
  ];
}

/**
 * 組合「機場接送」可同步的日曆事件清單（預約截止日、接送當日上車提醒）
 */
export function buildTransferCalendarSlots(legKey, data, flightDate = '') {
  if (!data) return [];
  const legLabel = legKey === 'outbound' ? '去程機場接送' : '回程機場接送';
  const baseDesc = [
    `預約狀態：${data.booked ? '已預約' : '尚未預約'}`,
    data.channel ? `管道：${data.channel}` : '',
    data.pickupLocation ? `上車地點：${data.pickupLocation}` : '',
    data.carSeatNote ? `汽座：${data.carSeatNote}` : '',
    data.luggageCount ? `行李：${data.luggageCount}` : '',
    data.driverName ? `司機：${data.driverName} ${data.driverPhone || ''} ${data.plateNo || ''}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  const deadlineParsed = parseDateTimeField(data.deadlineDate);
  const flightParsed = parseDateTimeField(flightDate);
  const pickupTimeClean = /^\d{1,2}:\d{2}$/.test(String(data.pickupTime || '').trim())
    ? String(data.pickupTime).trim().padStart(5, '0')
    : '';

  return [
    {
      slotKey: 'deadline',
      label: '預約截止日',
      title: `⏰ [${legLabel}預約截止]`,
      date: deadlineParsed.date,
      time: '09:00',
      description: `提醒確認${legLabel}是否已完成預約與兒童汽座！\n${baseDesc}`,
      location: data.pickupLocation || ''
    },
    {
      slotKey: 'pickup',
      label: '上車接送',
      title: `🚕 [${legLabel}] ${data.pickupLocation || ''}`.trim(),
      date: pickupTimeClean ? flightParsed.date : '',
      time: pickupTimeClean,
      description: baseDesc,
      location: data.pickupLocation || ''
    }
  ];
}

/**
 * 計算卡片上的日曆同步狀態徽章資訊
 */
export function getCalendarSyncSummary(entity, slots) {
  const datedSlots = (slots || []).filter((s) => !!s.date);
  const eventsMap = (entity && entity.calendarEvents) || {};
  let syncedCount = 0;
  let errorCount = 0;
  let lastError = '';

  for (const s of datedSlots) {
    const rec = eventsMap[s.slotKey];
    if (rec && rec.status === 'synced' && rec.eventId) {
      syncedCount++;
    } else if (rec && rec.status === 'error') {
      errorCount++;
      if (rec.errorMsg) lastError = rec.errorMsg;
    }
  }

  return {
    totalDated: datedSlots.length,
    syncedCount,
    errorCount,
    lastError,
    hasDates: datedSlots.length > 0,
    allSynced: datedSlots.length > 0 && syncedCount === datedSlots.length,
    primarySlot: datedSlots[0] || null
  };
}

/**
 * 執行單一卡片（訂房／租車／接送）的自動日曆 Upsert / Delete 同步
 */
export async function syncEntityCalendarSlots({ entity, slots, integrations, forceDeleteAll = false }) {
  if (!entity) return { skipped: true, synced: 0, deleted: 0, errors: [] };
  if (!entity.calendarEvents || typeof entity.calendarEvents !== 'object') {
    entity.calendarEvents = {};
  }

  const url = (integrations?.calendarUrl || '').trim();
  const token = (integrations?.calendarToken || '').trim();

  if (!url) {
    for (const s of slots) {
      if (s.date && !forceDeleteAll) {
        const prev = entity.calendarEvents[s.slotKey] || {};
        if (!prev.eventId) {
          entity.calendarEvents[s.slotKey] = {
            ...prev,
            status: 'pending',
            errorMsg: '尚未設定 Google 日曆同步網址'
          };
        }
      }
    }
    return { skipped: true, reason: 'unconfigured', synced: 0, deleted: 0, errors: [] };
  }

  let synced = 0;
  let deleted = 0;
  const errors = [];

  for (const s of slots) {
    const prev = entity.calendarEvents[s.slotKey] || {};
    const existingEventId = prev.eventId || '';

    // 刪除或日期已清空
    if (forceDeleteAll || !s.date) {
      if (!existingEventId) continue;
      try {
        await postCalendarBridge(url, {
          token,
          action: 'delete',
          eventId: existingEventId,
          title: s.title,
          date: '',
          time: '',
          description: ''
        });
        delete entity.calendarEvents[s.slotKey];
        deleted++;
      } catch (err) {
        errors.push(`${s.label}刪除失敗：${err.message}`);
        entity.calendarEvents[s.slotKey] = {
          ...prev,
          status: 'error',
          errorMsg: err.message
        };
      }
      continue;
    }

    // 新增或更新
    try {
      const res = await postCalendarBridge(url, {
        token,
        action: 'upsert',
        eventId: existingEventId,
        title: s.title,
        date: s.date,
        time: s.time || '',
        description: s.description || ''
      });
      const returnedId = String(res?.eventId || res?.id || existingEventId || `gcal_${Date.now()}`);
      entity.calendarEvents[s.slotKey] = {
        eventId: returnedId,
        status: 'synced',
        syncedAt: nowIso(),
        date: s.date,
        time: s.time || '',
        errorMsg: ''
      };
      synced++;
    } catch (err) {
      errors.push(`${s.label}同步失敗：${err.message}`);
      entity.calendarEvents[s.slotKey] = {
        ...prev,
        eventId: existingEventId,
        status: 'error',
        errorMsg: err.message
      };
    }
  }

  return { skipped: false, synced, deleted, errors };
}

/**
 * 參考用 Apps Script 範例（僅顯示給使用者自行貼入 Google Apps Script，不含任何憑證）
 */
export const APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  var SECRET_TOKEN = '請改成您自己的暗號';
  try {
    var body = JSON.parse(e.postData.contents || '{}');
    if (SECRET_TOKEN && body.token !== SECRET_TOKEN) {
      return jsonOut({ ok: false, error: '同步暗號 Token 不符' });
    }
    if (body.action === 'ping') {
      return jsonOut({ ok: true, message: '連線成功！已連上 Google 日曆' });
    }
    var cal = CalendarApp.getDefaultCalendar();
    if (body.action === 'delete') {
      if (body.eventId) {
        var evDel = cal.getEventById(body.eventId);
        if (evDel) evDel.deleteEvent();
      }
      return jsonOut({ ok: true, deleted: true });
    }
    // upsert
    if (body.eventId) {
      var oldEv = cal.getEventById(body.eventId);
      if (oldEv) oldEv.deleteEvent();
    }
    var ev;
    if (body.time) {
      var start = new Date(body.date + 'T' + body.time + ':00+09:00');
      var end = new Date(start.getTime() + 60 * 60 * 1000);
      ev = cal.createEvent(body.title, start, end, { description: body.description || '' });
    } else {
      ev = cal.createAllDayEvent(body.title, new Date(body.date + 'T00:00:00'), { description: body.description || '' });
    }
    return jsonOut({ ok: true, eventId: ev.getId() });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}
function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}`;
