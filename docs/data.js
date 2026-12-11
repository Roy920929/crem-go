/**
 * CREM Go! — Unified Shared JSON Schema & Demo Data
 * Schema Version: 1
 * Supports Offline-First localStorage + Last-Write-Wins (LWW) Cloud Sync
 */

export const SCHEMA_VERSION = 6;
export const STORAGE_KEY = 'cremgo_fuji_state_v1';
export const INTEGRATIONS_STORAGE_KEY = 'cremgo_integrations_v1';
export const FONT_PREF_KEY = 'cremgo_font_theme_v1';
export const ITIN_VIEW_KEY = 'cremgo_itin_view_mode_v1';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const GEMINI_FALLBACK_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];

export const DAY_TRANSPORT_LABELS = {
  drive: { label: '自駕', badgeClass: 'badge-coral', icon: '🚗', showMapCode: true },
  'drive-to-return': { label: '自駕→橫濱還車', badgeClass: 'badge-amber', icon: '🚗', showMapCode: true },
  transit: { label: '橫濱電車・計程車', badgeClass: 'badge-sage', icon: '🚃', showMapCode: false },
  charter: { label: '包車送機', badgeClass: 'badge-cream', icon: '🚐', showMapCode: false }
};

export function normalizeGeminiModelName(model) {
  const clean = String(model || '').trim();
  if (!clean) return DEFAULT_GEMINI_MODEL;
  // 自動遷移已下架的 Gemini 2.0 / 2.5 舊模型至 gemini-3.8-flash
  if (/^gemini-2(\.0|\.5)?(-|$)/i.test(clean)) {
    return DEFAULT_GEMINI_MODEL;
  }
  return clean;
}

export const FONT_THEMES = [
  {
    key: 'jp-minimal',
    name: '日系極簡俐落',
    tag: '預設推薦',
    sample: '河口湖・富士山親子自駕 09:00',
    desc: 'Zen Kaku Gothic New + DM Sans，清爽俐落有留白感'
  },
  {
    key: 'geo-modern',
    name: '現代幾何簡約',
    tag: '極致易讀',
    sample: '河口湖・富士山親子自駕 09:00',
    desc: 'IBM Plex Sans TC + Plus Jakarta Sans，時間與數字最清晰'
  },
  {
    key: 'editorial-mincho',
    name: '雜誌微明體',
    tag: '日雜旅誌',
    sample: '河口湖・富士山親子自駕 09:00',
    desc: '標題 Shippori Mincho、內文 Zen Kaku，溫雅雜誌感'
  },
  {
    key: 'literary-kai',
    name: '溫潤文青楷體',
    tag: '手寫質感',
    sample: '河口湖・富士山親子自駕 09:00',
    desc: 'LXGW WenKai TC 霞鶩文楷，溫潤手帳風格'
  },
  {
    key: 'system',
    name: '系統預設',
    tag: '原本圓體',
    sample: '河口湖・富士山親子自駕 09:00',
    desc: '保留原本圓體與系統預設字體'
  }
];

export const SAKURA_SITES = [
  {
    id: 'sakura_nkishou',
    name: '日本氣象株式會社（櫻花導航 JMC）',
    url: 'https://n-kishou.com/corp/news-contents/sakura/',
    tag: '最早發布',
    desc: '最早發布橫濱・關東櫻花開花與滿開預測（2027 年預報約 1–2 月起更新），每週一追蹤基準。'
  },
  {
    id: 'sakura_weathernews',
    name: 'Weathernews 櫻花頻道',
    url: 'https://weathernews.jp/sakura/',
    tag: '即時照片',
    desc: '花況更新快，可看網友回報的南足柄春めき櫻與橫濱根岸森林公園即時實拍。'
  },
  {
    id: 'sakura_tenki',
    name: '日本氣象協會 tenki.jp',
    url: 'https://tenki.jp/sakura/',
    tag: '天氣連動',
    desc: '結合每日氣溫、降雨與賞櫻指數，出發前評估 3/21 南足柄是否繞行最實用。'
  },
  {
    id: 'sakura_weathermap',
    name: 'Weathermap 櫻花前線',
    url: 'https://sakura.weathermap.jp/',
    tag: '視覺前線圖',
    desc: '視覺化關東與靜岡開花前線，一眼對照橫濱（3/24、3/26）與御殿場（秩父宮枝垂櫻）花期。'
  },
  {
    id: 'sakura_walkerplus',
    name: 'Walkerplus 賞櫻名所',
    url: 'https://hanami.walkerplus.com/',
    tag: '單點花況',
    desc: '可精準查詢「根岸森林公園」、「一ノ堰ハラネ／春木径」、「新港パーク」單點開花進度。'
  },
  {
    id: 'sakura_minamiashigara',
    name: '南足柄市・春めき桜＆橫濱觀光情報',
    url: 'https://www.city.minamiashigara.kanagawa.jp/kankou/flower/harumeki.html',
    tag: '早櫻在地',
    desc: '南足柄「春めき桜」（一ノ堰ハラネ／春木径・幸せ道）3 月中下旬官方開花狀態公告。'
  }
];

export function createDefaultSakuraTracker(ts = nowIso()) {
  return {
    id: 'sakura_main',
    updatedAt: ts,
    customNotes: [
      {
        id: 'sakura_note_2027_1',
        title: 'Day 2（3/21）條件式早櫻：南足柄 一ノ堰ハラネ／春木径・幸せ道',
        url: 'https://www.city.minamiashigara.kanagawa.jp/kankou/flower/harumeki.html',
        note: '春めき桜（3 月中下旬見頃）。出發前依 3/15 總結評估：花況好＋晴天就繞去停 45–60 分；否則好市多採買完直達 VACILANDO。',
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'sakura_note_2027_2',
        title: 'Day 5（3/24）＆ Day 7（3/26）主場：橫濱根岸森林公園（染井吉野）',
        url: 'https://hanami.walkerplus.com/',
        note: '3/24 先看（可能約五分開，10:00 前停車位較穩）；3/26 較近滿開，可由 OMO5 搭計程車 15 分再訪。',
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'sakura_note_2027_3',
        title: 'Day 7（3/26）17:50 黃金時刻：カップヌードルミュージアムパーク（新港パーク）',
        url: 'https://www.google.com/maps/search/?api=1&query=35.456411,139.637854',
        note: 'Carol 指定點（35.456411, 139.637854）：隔水正對摩天輪拍夕陽＋櫻花＋點燈；順走汽車道與さくら通り空中步道。',
        updatedAt: ts,
        deleted: false
      }
    ],
    aiForecast: null
  };
}

export function createDefaultPreferences(ts = nowIso()) {
  let savedFont = 'jp-minimal';
  try {
    const raw = localStorage.getItem(FONT_PREF_KEY);
    if (raw && FONT_THEMES.some((f) => f.key === raw)) savedFont = raw;
  } catch {
    // ignore
  }
  return {
    id: 'prefs_main',
    fontTheme: savedFont,
    updatedAt: ts
  };
}

export function createDefaultIntegrations(ts = '') {
  return {
    calendarUrl: '',
    calendarToken: '',
    geminiApiKey: '',
    geminiModel: DEFAULT_GEMINI_MODEL,
    geminiEnableSearch: true,
    updatedAt: ts || '1970-01-01T00:00:00.000Z'
  };
}

export function loadLocalIntegrations() {
  try {
    const raw = localStorage.getItem(INTEGRATIONS_STORAGE_KEY);
    if (!raw) return createDefaultIntegrations();
    const parsed = JSON.parse(raw);
    const rawModel = (parsed?.geminiModel || '').trim();
    const migratedModel = normalizeGeminiModelName(rawModel);
    const clean = {
      ...createDefaultIntegrations(),
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
      geminiModel: migratedModel,
      geminiEnableSearch: parsed?.geminiEnableSearch !== false
    };
    if (rawModel && rawModel !== migratedModel) {
      localStorage.setItem(INTEGRATIONS_STORAGE_KEY, JSON.stringify(clean));
    }
    return clean;
  } catch {
    return createDefaultIntegrations();
  }
}

export function saveLocalIntegrations(integrations) {
  try {
    const clean = {
      calendarUrl: (integrations?.calendarUrl || '').trim(),
      calendarToken: (integrations?.calendarToken || '').trim(),
      geminiApiKey: (integrations?.geminiApiKey || '').trim(),
      geminiModel: normalizeGeminiModelName(integrations?.geminiModel),
      geminiEnableSearch: integrations?.geminiEnableSearch !== false,
      updatedAt: integrations?.updatedAt || nowIso()
    };
    localStorage.setItem(INTEGRATIONS_STORAGE_KEY, JSON.stringify(clean));
    return clean;
  } catch {
    return integrations;
  }
}

export const PLAN_COLOR_PALETTE = [
  { hex: '#E8927C', name: '蜜桃珊瑚' },
  { hex: '#7FA68A', name: '鼠尾草綠' },
  { hex: '#D4A359', name: '焦糖琥珀' },
  { hex: '#6E95AD', name: '富士湖藍' },
  { hex: '#A882A6', name: '薰衣草紫' },
  { hex: '#C97B84', name: '乾燥玫瑰' }
];

/**
 * 依現有方案自動產生下一個字母代號（Plan A, B, C, D, E... Z, AA...）
 */
export function indexToPlanLetter(idx) {
  let n = idx;
  let letters = '';
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letters;
}

export function getNextPlanCode(plans = []) {
  const used = new Set(plans.map((p) => (p.code || '').trim().toUpperCase()));
  for (let i = 0; i < 100; i++) {
    const candidate = `Plan ${indexToPlanLetter(i)}`;
    if (!used.has(candidate.toUpperCase())) return candidate;
  }
  return `Plan ${plans.length + 1}`;
}

export function getSelectedPlan(branch) {
  const plans = Array.isArray(branch?.plans) ? branch.plans : [];
  if (plans.length === 0) return null;
  return plans.find((p) => p.id === branch.selectedPlanId) || plans[0];
}

export function generateId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  return `${prefix}_${rand}`;
}

export function nowIso() {
  return new Date().toISOString();
}

function addDaysStr(daysFromNow) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 台灣出發 ↔ 日本富士山親子自駕常見飛法比較表
 */
export const AIRPORT_ROUTES = [
  {
    id: 'tsa_hnd',
    fromCode: 'TSA',
    fromName: '台北松山',
    toCode: 'HND',
    toName: '東京羽田',
    label: '松山 TSA → 羽田 HND',
    badge: '親子首推・市區出發超輕鬆',
    flightsSummary: '日航、全日空、長榮、華航每日多班，多為早去午/晚回黃金時段',
    customsSpeed: '快（約 25–45 分鐘，動線短推車友善）',
    driveToKawaguchiko: '約 1 小時 50 分 – 2 小時 20 分（經中央道 / 東名）',
    driveToGotemba: '約 1 小時 25 分 – 1 小時 45 分（直上東名高速）',
    familyScore: 5,
    pros: '松山離市區近、羽田通關快且直通橫濱/東名高速，免穿越東京都心塞車。',
    cons: '票價通常較成田略高，熱門連假需提早 3–4 個月卡位。'
  },
  {
    id: 'tpe_hnd',
    fromCode: 'TPE',
    fromName: '桃園機場',
    toCode: 'HND',
    toName: '東京羽田',
    label: '桃園 TPE → 羽田 HND',
    badge: '早去晚回・租車車程短',
    flightsSummary: '虎航紅眼班次、樂桃與部分聯航／轉機選擇；選擇較松山少',
    customsSpeed: '快（約 30–50 分鐘）',
    driveToKawaguchiko: '約 1 小時 50 分 – 2 小時 20 分',
    driveToGotemba: '約 1 小時 25 分 – 1 小時 45 分',
    familyScore: 4,
    pros: '抵達羽田後取車開往御殿場或河口湖最省時，育嬰室設備新穎齊全。',
    cons: '桃園直飛羽田以廉航紅眼時段為主，帶幼兒較考驗睡眠體力。'
  },
  {
    id: 'tpe_nrt',
    fromCode: 'TPE',
    fromName: '桃園機場',
    toCode: 'NRT',
    toName: '東京成田',
    label: '桃園 TPE → 成田 NRT',
    badge: '航班最多・票價彈性最高',
    flightsSummary: '星宇、長榮、華航、日航、全日空、酷航、虎航等，每日超多時段任選',
    customsSpeed: '中等（約 45–80 分鐘，旺季排隊較長）',
    driveToKawaguchiko: '約 2 小時 45 分 – 3 小時 30 分（需經首都高或圈央道）',
    driveToGotemba: '約 2 小時 20 分 – 3 小時（建議走圈央道避開市區塞車）',
    familyScore: 4,
    pros: '大飛機（A350/787）與星宇等親子友善航空選擇多，票價與哩程票好找。',
    cons: '取車後開到富士山約 3 小時，建議途中在海老名 SA 休息放風兼餵奶。'
  },
  {
    id: 'tpe_fsz',
    fromCode: 'TPE',
    fromName: '桃園機場',
    toCode: 'FSZ',
    toName: '富士山靜岡',
    label: '桃園 TPE → 靜岡 FSZ',
    badge: '超近富士山・小機場免久候',
    flightsSummary: '華航／包機或季節性直飛航班（週飛特定日，需留意班表）',
    customsSpeed: '極快（約 15–25 分鐘，下機馬上取車）',
    driveToKawaguchiko: '約 1 小時 55 分 – 2 小時 15 分（經新東名＋朝霧高原超美）',
    driveToGotemba: '約 1 小時 10 分 – 1 小時 25 分（全程高速超順暢）',
    familyScore: 4,
    pros: '通關領行李閃電快、出機場即上高速，沿途看富士山南側視野絕佳。',
    cons: '直飛班次少且非每日飛，機場免稅店與餐飲選擇較精簡。'
  }
];

/**
 * 親子友善標籤定義
 */
export const FAMILY_TAGS = [
  { key: 'nursingRoom', label: '育嬰室', icon: '🤱' },
  { key: 'hotWater70', label: '70°C 調乳熱水', icon: '🍼' },
  { key: 'diaperTable', label: '尿布台', icon: '👶' },
  { key: 'cleanToilet', label: '乾淨廁所', icon: '🚻' },
  { key: 'strollerFriendly', label: '推車友善', icon: '🛞' }
];

export const MAP_CATEGORIES = [
  { key: 'all', label: '全部地標', icon: '📍', color: '#E8927C' },
  { key: 'wishlist', label: '我想去的點', icon: '⭐', color: '#E8A85B' },
  { key: 'outlet', label: '百貨／Outlet', icon: '🛍️', color: '#C97B84' },
  { key: 'baby_store', label: '母嬰用品店', icon: '🧸', color: '#E8927C' },
  { key: 'attraction', label: '親子友善景點', icon: '🗻', color: '#7FA68A' },
  { key: 'restaurant', label: '親子餐廳', icon: '🍽️', color: '#D48C6A' },
  { key: 'hotel', label: '住宿飯店', icon: '🏨', color: '#6E8EA0' },
  { key: 'nearby', label: '周邊精選推薦', icon: '✨', color: '#9A86B3' }
];

export const HOTEL_FACILITY_DEFS = [
  { key: 'pool', label: '室內／戶外泳池', icon: '🏊' },
  { key: 'onsen', label: '溫泉／貸切風呂', icon: '♨️' },
  { key: 'laundry', label: '投幣洗烘衣機', icon: '🧺' },
  { key: 'babyCrib', label: '嬰兒床', icon: '🛏️' },
  { key: 'bedGuard', label: '床圍', icon: '🛡️' },
  { key: 'babyTub', label: '嬰兒澡盆', icon: '🛁' },
  { key: 'sterilizer', label: '奶瓶消毒鍋', icon: '🍼' },
  { key: 'kettleMicrowave', label: '房間微波爐／快煮壺', icon: '♨️' }
];

export const RESTAURANT_TAGS = [
  '兒童餐椅',
  '榻榻米／包廂',
  '附設停車場',
  '推車可入內',
  '有兒童餐',
  '免久候'
];

export const PACKING_CATEGORIES = [
  { key: 'all', label: '全部' },
  { key: 'shared', label: '共同必帶' },
  { key: 'baby', label: '寶寶專屬' },
  { key: 'docs_drive', label: '自駕與出國證件' },
  { key: 'husband', label: '老公' },
  { key: 'wife', label: '老婆' }
];

/**
 * 親子自駕手指日語大字卡（內建 8 張實用情境）
 */
export const FINGER_CARDS = [
  {
    id: 'fc_nursing',
    category: '育嬰室',
    icon: '🤱',
    title: '詢問育嬰室與尿布台',
    jp: 'すみません、授乳室とおむつ替え台はどこにありますか？',
    kana: 'Sumimasen, junyūshitsu to omutsugaedai wa doko ni arimasu ka?',
    zh: '不好意思，請問育嬰室和換尿布台在哪裡？',
    extraJp: 'パパも入れますか？',
    extraZh: '請問爸爸也可以進入嗎？'
  },
  {
    id: 'fc_hotwater',
    category: '泡奶熱水',
    icon: '🍼',
    title: '請求 70°C 以上泡奶熱水',
    jp: '赤ちゃんのミルクを作りたいので、70度以上のお湯をいただけますか？',
    kana: 'Akachan no miruku o tsukuritai node, 70-do ijō no oyu o itadakemasu ka?',
    zh: '請問可以給我 70 度以上的熱水嗎？我想幫寶寶泡牛奶。',
    extraJp: 'この水筒に入れていただけますか？',
    extraZh: '請問可以幫我裝在這個保溫瓶裡嗎？'
  },
  {
    id: 'fc_chair',
    category: '親子用餐',
    icon: '🍽️',
    title: '需要兒童餐椅與餐具',
    jp: '子ども用の椅子と、子ども用の食器（フォーク・スプーン）をお願いできますか？',
    kana: 'Kodomo-yō no isu to, kodomo-yō no shokki o onegai dekimasu ka?',
    zh: '請問可以提供兒童餐椅和兒童餐具（叉子、湯匙）嗎？',
    extraJp: '取り分け用のお皿もいただけますか？',
    extraZh: '也請給我一個分食用的小碗盤，謝謝！'
  },
  {
    id: 'fc_stroller',
    category: '推車停放',
    icon: '🛞',
    title: '詢問嬰兒車停放處',
    jp: 'ベビーカーのまま入っても大丈夫ですか？置く場所はありますか？',
    kana: 'Bebīkā no mama haitte mo daijōbu desu ka? Oku basho wa arimasu ka?',
    zh: '請問嬰兒車可以直接推進去嗎？還是有指定停放的位置呢？',
    extraJp: '折りたたんで置きます。',
    extraZh: '我可以先把推車收折起來放。'
  },
  {
    id: 'fc_gas',
    category: '自駕加油',
    icon: '⛽',
    title: '加油請加 Regular（紅槍）加滿',
    jp: 'レギュラー満タンでお願いします。クレジットカードは使えますか？',
    kana: 'Regyurā mantan de onegaishimasu. Kurejitto kādo wa tsukaemasu ka?',
    zh: '請幫我加 Regular（紅槍無鉛汽油）加滿！請問可以刷信用卡嗎？',
    extraJp: '領収書（レシート）をください。',
    extraZh: '請給我收據（還車確認用）。'
  },
  {
    id: 'fc_microwave',
    category: '副食品加熱',
    icon: '🥣',
    title: '嬰兒副食品能否協助微波加熱',
    jp: 'すみません、持ち込んだ離乳食を電子レンジで温めていただけますか？',
    kana: 'Sumimasen, mochikonda rinyūshoku o denshi renji de atatamete itadakemasu ka?',
    zh: '不好意思，請問可以協助將自帶的嬰兒副食品微波加熱嗎？',
    extraJp: '袋のまま温められます。',
    extraZh: '這個包裝袋可以直接微波加熱。'
  },
  {
    id: 'fc_parking_tax',
    category: '停車與退稅',
    icon: '🅿️',
    title: '停車折抵與免稅櫃檯',
    jp: '駐車券の割引処理と、免税（Tax-Free）カウンターはどこですか？',
    kana: 'Chūshaken no waribiki shori to, menzei kauntā wa doko desu ka?',
    zh: '請問停車券折抵要怎麼辦理？免稅（Tax-Free）櫃檯在哪裡？',
    extraJp: 'パスポートを持っています。',
    extraZh: '我有隨身攜帶護照正本。'
  },
  {
    id: 'fc_medical',
    category: '緊急醫療',
    icon: '🏥',
    title: '寶寶身體不適尋求協助',
    jp: '子どもが体調を崩しました。近くに小児科か薬局はありますか？',
    kana: 'Kodomo ga taichō o kuzushimashita. Chikaku ni shōnika ka yakkyoku wa arimasu ka?',
    zh: '我的小孩身體不舒服，請問附近有小兒科診所或藥局嗎？',
    extraJp: '熱があります。英語か翻訳アプリで話せますか？',
    extraZh: '孩子有發燒，我們可以用英文或翻譯 App 溝通嗎？'
  }
];

/**
 * 富士山自駕與親子注意事項
 */
export const DRIVING_AND_FAMILY_TIPS = [
  {
    id: 'tip_rhd',
    icon: '🚘',
    title: '日本右駕核心口訣',
    color: '#E8927C',
    items: [
      '「左小右大」：左轉貼近左側轉小彎，右轉跨過對向車道轉大彎。',
      '「雨刷 vs 方向燈」：日本車方向燈在右側、雨刷在左側，口訣「靠窗打方向燈」。',
      '「止まれ（紅色倒三角）」：看到必ず完全煞停 3 秒左右確認再出發，當地抓得非常嚴格。',
      '「禮讓行人」：無號誌斑馬線只要有行人等待，務必提前停讓。'
    ]
  },
  {
    id: 'tip_fuji_road',
    icon: '🗻',
    title: '富士山山區霧氣、雪胎與夜間駕駛',
    color: '#7FA68A',
    items: [
      '11 月下旬～4 月初河口湖／山中湖早晚路面易結霜或突降雪，租車務必加選「雪胎（スタッドレスタイヤ / Snow Tires）」。',
      '山區午後常起濃霧（特別是御殿場往山中湖／籠坂峠路段），提早開啟近光燈與霧燈，拉長車距。',
      '湖畔道路與山路夜間路燈稀少，帶小孩盡量於日落前抵達飯店或回程，避免疲勞夜間開山路。',
      '高速公路休息站（如海老名 SA、談合坂 SA、足柄 SA）都有超完善的育嬰室、熱水與寬敞停車格，非常適合當作中繼站。'
    ]
  },
  {
    id: 'tip_customs',
    icon: '✈️',
    title: '海關規定與嬰幼兒副食品攜帶',
    color: '#8C7A6B',
    items: [
      '嬰兒配方奶、母乳、液態副食品與兒童常備退燒藥水不受 100ml 限制，過安檢時主動取出單獨受檢即可。',
      '切勿攜帶任何含「肉類成分」的寶寶粥或肉鬆入境日本（日本檢疫極嚴），建議帶純蔬菜／魚類款或直接去西松屋買日本寶寶粥。',
      '出發前先填好 Visit Japan Web（VJW），把全家人的入境審查與海關申報 QR Code 截圖存相簿離線可用。',
      '嬰兒推車可於報到時申請「機邊託運（Gate Check）」，一路推到登機門再交給地勤。'
    ]
  },
  {
    id: 'tip_emergency',
    icon: '🆘',
    title: '日本緊急聯絡與親子求援電話',
    color: '#D96B6B',
    items: [
      '報警（交通事故必報警才可申請租車保險）：110',
      '救護車／火警：119（若講中文可請飯店櫃檯或撥旅遊熱線協助翻譯）',
      '日本小兒急診電話諮詢（晚上小孩發燒可諮詢）：#8000',
      'JAF 日本道路救援：#8139（優先撥打租車公司提供的 24H 中文道路救援專線）',
      '觀光廳 24H 中文旅遊與緊急支援專線（JNTO）：050-3816-2787',
      '台北駐日經濟文化代表處急難救助：080-1009-7179（日本境內直撥）'
    ]
  }
];

/**
 * 預設日本當地送機包車結構（橫濱 → 成田機場）
 */
export function createDefaultJapanCharter(ts = nowIso()) {
  return {
    updatedAt: ts,
    booked: false,
    date: '2027-03-27',
    pickupTime: '09:30',
    pickupLocation: 'OMO5 横浜馬車道 by 星野リゾート（中区北仲通 5-57-2）',
    dropoffLocation: '成田國際機場（NRT）',
    duration: '約 90–120 分（13:45 起飛，建議 09:30 出發）',
    estimatedCost: '約 ¥23,000–32,000 起（兒童座椅約 ¥2,000／台）',
    vehicleNote: '2 張兒童座椅（Elio＋Milo）＋大型行李，建議指定 Hiace 車型',
    deadlineDate: '2027-02-10',
    channel: '日本包車送機（出發前 1–2 個月預訂）',
    driverName: '',
    driverPhone: '',
    plateNo: '',
    notes: '橫濱期間不開車，退房後直接飯店門口上車直達成田機場。'
  };
}

/**
 * 預設「2027-03-20 – 03-27 行前搶票與確認時間軸」
 */
export function createDefaultPreTripTodos(ts = nowIso()) {
  return [
    {
      id: 'todo_vacilando',
      stage: '現在優先',
      dueDate: '',
      title: '確認 VACILANDO 富士ヶ嶺：嬰兒床、兒童餐椅、樓梯／暖爐安全、10:00 入住與 14:00 退房',
      note: '山梨県南都留郡富士河口湖町富士ヶ嶺 1110-78（一棟貸し別荘），一併確認嬰幼兒同住費用。',
      urgent: false,
      done: false,
      updatedAt: ts,
      deleted: false
    },
    {
      id: 'todo_car_rental',
      stage: '現在優先',
      dueDate: '',
      title: '預訂租車（3/20 成田取車 → 3/24 橫濱異地還車）：大行李廂＋雙汽座＋ETC＋雪胎詢問',
      note: '需嬰兒座椅（Milo 7m）＋幼兒汽座（Elio 1y11m），並裝得下好市多幕張採買戰利品；詢問 3 月下旬山區雪胎。',
      urgent: false,
      done: false,
      updatedAt: ts,
      deleted: false
    },
    {
      id: 'todo_license',
      stage: '現在優先',
      dueDate: '',
      title: '辦理台灣駕照日文譯本（監理站申請，非國際駕照）',
      note: '出發當天需同時攜帶「台灣駕照正本＋日文譯本＋護照」。',
      urgent: false,
      done: false,
      updatedAt: ts,
      deleted: false
    },
    {
      id: 'todo_omo5',
      stage: '現在優先',
      dueDate: '',
      title: '預訂 OMO5 横浜馬車道 by 星野リゾート（3/24–3/27，3 晚）並預約免費嬰兒床',
      note: '6 歲以下添い寝免費、全房型附廚房與洗濯乾燥機、1F 有 LINCOS 超市；飯店無專用停車場（抵達即還車）。',
      urgent: false,
      done: false,
      updatedAt: ts,
      deleted: false
    },
    {
      id: 'todo_charter',
      stage: '出發前 1–2 個月',
      dueDate: '2027-02-10',
      title: '預訂 3/27 橫濱 → 成田包車送機（指定 Hiace＋2 張兒童座椅，09:30 出發）',
      note: '行情約 ¥23,000–32,000 起，兒童座椅約 ¥2,000／台。',
      urgent: false,
      done: false,
      updatedAt: ts,
      deleted: false
    },
    {
      id: 'todo_toy_museum',
      stage: '出發前 1 個月',
      dueDate: '2027-02-20',
      title: '線上購買「富士山木のおもちゃ美術館」3/24 門票（Asoview）',
      note: '1 歲以上收費（Elio 需票、Milo 免費）；每週二休館，3/24（週三）正常營業。',
      urgent: false,
      done: false,
      updatedAt: ts,
      deleted: false
    },
    {
      id: 'todo_jojoen',
      stage: '出發前 1 個月',
      dueDate: '2027-02-20',
      title: '訂位「叙々苑 横浜スカイビル 28F」3/25 午餐（詢問兒童椅／包廂）',
      note: '與寶可夢中心橫濱（8F）同棟，動線最順。',
      urgent: false,
      done: false,
      updatedAt: ts,
      deleted: false
    },
    {
      id: 'todo_fumotoppara',
      stage: '出發前 1 個月',
      dueDate: '2027-02-20',
      title: '確認ふもとっぱら官網「金山テラス」3/22 非露營客日歸入場方式',
      note: '餐點 L.O. 14:00，非露營客「テラスのみ利用」停車 2 小時 ¥500（確認是否需日歸預約）。',
      urgent: false,
      done: false,
      updatedAt: ts,
      deleted: false
    },
    {
      id: 'todo_anpanman',
      stage: '搶票紅燈・2027-02-25 10:00 JST',
      dueDate: '2027-02-25',
      title: '搶購「橫濱麵包超人兒童博物館」3/25 日時指定 WEB 票（28 天前 10:00 日本時間開賣）',
      note: '1 歲以上 ¥2,200–2,800（Elio 需票、Milo 免費）。3F 寶寶區與體能區 1/12–4/15 改裝關閉，2F 與 1F 照常、當日可再入館。',
      urgent: true,
      done: false,
      updatedAt: ts,
      deleted: false
    },
    {
      id: 'todo_final_week',
      stage: '出發前 1 週（3/13–3/15）',
      dueDate: '2027-03-13',
      title: '最終確認：各住宿嬰兒床、牧場／美術館營業日曆＋3/15 櫻花總結決定 Day 2 是否繞南足柄',
      note: '對照 JMC / Weathernews / tenki.jp 橫濱與南足柄春めき櫻花況，決定 3/21 走直達或賞櫻。',
      urgent: false,
      done: false,
      updatedAt: ts,
      deleted: false
    }
  ];
}

/**
 * 產生完整的「2027 富士・橫濱 8 天 7 夜親子旅（Elio 1y11m + Milo 7m）」真實行程資料
 */
export function createDemoState() {
  const ts = nowIso();
  const startDate = '2027-03-20';
  const endDate = '2027-03-27';

  return {
    schemaVersion: SCHEMA_VERSION,
    isDemo: true,
    updatedAt: ts,
    exchangeRate: 0.215, // 1 JPY -> TWD
    tripInfo: {
      id: 'trip_main',
      title: '2027 富士・橫濱 8 天 7 夜親子旅',
      startDate,
      endDate,
      adults: 2,
      children: 2,
      childAgesNote: 'Elio（1歲11個月・幼兒汽座/1歲以上需票）＋ Milo（7個月・嬰兒座椅/免費）',
      updatedAt: ts,
      selectedAirportRouteId: 'tpe_nrt',
      dayTransportModes: {
        1: 'drive',
        2: 'drive',
        3: 'drive',
        4: 'drive',
        5: 'drive-to-return',
        6: 'transit',
        7: 'transit',
        8: 'charter'
      },
      flightSearch: {
        from: 'TPE',
        to: 'NRT',
        departDate: startDate,
        returnDate: endDate,
        adults: 2,
        children: 2,
        updatedAt: ts
      },
      flights: {
        updatedAt: ts,
        outbound: {
          flightNo: '待填入班號',
          airline: '桃園 → 成田（3/20 14:20 抵達）',
          date: startDate,
          departAirport: 'TPE 桃園機場',
          arriveAirport: 'NRT 東京成田',
          departTime: '10:00',
          arriveTime: '14:20',
          terminal: 'TPE → NRT（抵達成田後取車開往幕張，約 45 分）',
          checkinNote: '起飛前 2.5–3 小時抵達機場報到；兩寶（Elio＋Milo）優先使用親子友善通道',
          baggageAllowance: '託運行李＋兩台汽座不需自帶（日本租車＆包車預約）',
          strollerNote: '申請機邊託運（Gate Check），折疊收納袋先裝好掛名牌'
        },
        return: {
          flightNo: '待填入班號',
          airline: '成田 → 桃園（3/27 13:45 起飛）',
          date: endDate,
          departAirport: 'NRT 東京成田',
          arriveAirport: 'TPE 桃園機場',
          departTime: '13:45',
          arriveTime: '16:50',
          terminal: 'NRT → TPE（09:30 由 OMO5 橫濱馬車道搭包車出發，車程 90–120 分）',
          checkinNote: '建議 11:15–11:30 抵達成田機場辦理報到與免稅採買，出境後有育嬰室與調乳熱水',
          baggageAllowance: '預留橫濱寶可夢／麵包超人＆藥妝戰利品空間',
          strollerNote: '過安檢後可借用成田機場免費推車至登機口'
        }
      },
      airportTransfer: {
        updatedAt: ts,
        outbound: {
          booked: false,
          channel: '台灣住家 → 桃園機場（信用卡接送／包車）',
          deadlineDate: '2027-03-01',
          pickupTime: '07:00',
          pickupLocation: '台灣住家大樓大廳',
          carSeatConfirmed: false,
          carSeatNote: '需 2 張汽座（Elio 幼兒汽座＋Milo 嬰兒提籃/座椅）',
          luggageCount: '大行李箱 × 2 + 登機箱 × 1 + 推車（＋預留回程戰利品）',
          driverName: '',
          driverPhone: '',
          plateNo: ''
        },
        return: {
          booked: false,
          channel: '桃園機場 → 台灣住家（信用卡接送／包車）',
          deadlineDate: '2027-03-01',
          pickupTime: '17:30',
          pickupLocation: '桃園機場入境大廳',
          carSeatConfirmed: false,
          carSeatNote: '需 2 張汽座（Elio＋Milo）',
          luggageCount: '大行李箱 × 2 + 戰利品袋 + 推車',
          driverName: '',
          driverPhone: '',
          plateNo: ''
        }
      },
      carRental: {
        updatedAt: ts,
        company: '成田機場取車 → 橫濱異地還車（待確認公司）',
        carModel: '大行李廂休旅／7人座（裝好市多採買＋雙汽座＋推車）',
        pickupBranch: '成田機場店（3/20 14:20 抵達後取車，開往幕張約 45 分）',
        pickupTime: '2027-03-20 15:30',
        returnBranch: '橫濱市區門市異地還車（3/24 入住 OMO5 後還車；異地還車費另計）',
        returnTime: '2027-03-24 17:30',
        freeCancelDate: '2027-03-10',
        fuelType: 'Regular 無鉛汽油（紅色油槍 ⛽）',
        etcNote: '加租 ETC 卡；3 月下旬富士ヶ嶺／山中湖清晨 0–5°C 偶有結霜殘雪，取車前確認雪胎需求',
        childSeatConfirmed: false,
        childSeatDetail: '預約 2 張汽座：嬰兒座椅（Milo 7m）＋幼兒汽座（Elio 1y11m）；必帶台灣駕照正本＋日文譯本',
        emergencyPhone: '0120-010-789（取車後更新租車公司 24H 救援專線）',
        bookingRef: '待預訂填入',
        calendarEvents: {}
      },
      japanCharter: createDefaultJapanCharter(ts)
    },

    preTripTodos: createDefaultPreTripTodos(ts),

    itinerary: [
      // ==================== Day 1 (3/20 六・自駕) ====================
      {
        id: 'itin_2027_d1_1',
        day: 1,
        time: '14:20',
        title: '抵達成田機場 → 取車開往幕張（車程約 45 分）',
        category: '自駕交通',
        address: '千葉県成田市古込1-1 成田國際機場',
        mapCode: '137 645 362*22',
        lat: 35.772,
        lng: 140.3929,
        parking: '租車公司接駁車取車（現場確認雙汽座 ISOFIX 穩固＋雪胎）',
        businessHours: '14:20 抵達',
        closedDays: '無',
        carolTip: '成田→幕張約 45 分；取車確認兩張汽座與 ETC',
        notes: '必帶台灣駕照正本＋日文譯本（非國際駕照）。先檢查行李廂能否放入好市多大採買。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d1_2',
        day: 1,
        time: '16:30',
        title: '幕張 Airbnb 入住安頓',
        category: '住宿休息',
        address: '千葉県千葉市美浜区（海浜幕張周邊）',
        mapCode: '',
        lat: 35.6485,
        lng: 140.0419,
        parking: '依 Airbnb 房東指示停車',
        businessHours: '依房東入住時間',
        closedDays: '無',
        carolTip: '先放行李讓兩寶活動一下',
        notes: '幕張僅住 1 晚，只需拿今晚換洗衣物，大行李不必全攤開。',
        tags: { nursingRoom: false, hotWater70: true, diaperTable: false, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d1_3',
        day: 1,
        time: '17:30',
        title: '海濱幕張購物＆晚餐（可彈性先逛好市多幕張避開週日人潮）',
        category: '百貨購物',
        address: '千葉県千葉市美浜区豊砂1-4（好市多幕張／AEON Mall 幕張新都心）',
        mapCode: '6 520 715*12',
        lat: 35.6561,
        lng: 140.0258,
        parking: '商場大型平面／立體免費停車場',
        businessHours: '10:00–20:00（好市多）／10:00–21:00（AEON）',
        closedDays: '無',
        carolTip: '若體力夠可趁週六傍晚先逛好市多，避開週日早上人潮',
        notes: '台灣好市多會員卡可在日本使用！AEON Mall 幕張新都心內有大型育嬰室、70°C 熱水與西松屋／阿卡將補給。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // ==================== Day 2 (3/21 日・自駕) ====================
      {
        id: 'itin_2027_d2_1',
        day: 2,
        time: '09:30',
        title: '好市多幕張倉庫店（採買別墅 BBQ 肉類、麵包、飲料）',
        category: '母嬰採買',
        address: '千葉県千葉市美浜区豊砂1-4 コストコ幕張倉庫店',
        mapCode: '6 520 744*36',
        lat: 35.6568,
        lng: 140.0249,
        parking: '好市多附設免費大型停車場',
        businessHours: '10:00–20:00（週日人多建議開門前抵達）',
        closedDays: '無',
        aiStatus: 'warn',
        statusReason: '週日人潮較多，建議 10:00 開門即入場快買快走',
        carolTip: '台灣好市多卡通用；買肉／麵包／飲料大包裝，週日建議開門就進',
        notes: '採買分工：好市多買肉類、麵包、飲料大包裝；蔬菜、牛奶、副食品與尿布留到富士吉田／河口湖超市買。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d2_2',
        day: 2,
        time: '12:30',
        title: '富士吉田／河口湖超市採買（Ogino・MaxValu）＋順停山中湖平野の浜',
        category: '母嬰採買',
        address: '山梨県南都留郡富士河口湖町船津545-3（オギノ河口湖店）',
        mapCode: '161 241 620*41',
        lat: 35.4926,
        lng: 138.7605,
        parking: '大型免費平面停車場',
        businessHours: '09:00–21:00',
        closedDays: '無',
        carolTip: '幕張直達約 3h；買蔬菜／牛奶／袋裝副食品／尿布，順停平野の浜 20 分拍富士山',
        notes: '直達富士ヶ嶺路線會經過山中湖，天氣好可在平野の浜停 20 分鐘拍富士山，接著超市買齊 Day 2 晚餐 BBQ 與 Day 3 早餐食材。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d2_3',
        day: 2,
        time: '14:00',
        title: 'VACILANDO（富士ヶ嶺）一棟貸し別荘入住・午睡＆別墅 BBQ',
        category: '住宿休息',
        address: '山梨県南都留郡富士河口湖町富士ヶ嶺1110-78',
        mapCode: '161 063 412*55',
        lat: 35.4295,
        lng: 138.6062,
        parking: '別墅專屬免費停車位',
        businessHours: '10:00 起可入住（14:00 退房，出發前與房東再確認）',
        closedDays: '無',
        carolTip: '10:00 起即可入住！下午在 120㎡ 別墅安頓、兩寶午睡與準備 BBQ',
        notes: '3 房 120㎡ 附廚房與 BBQ 設備。抵達後先檢查暖爐與樓梯對 Elio／Milo 的安全防護。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // ==================== Day 3 (3/22 一・自駕) ====================
      {
        id: 'itin_2027_d3_1',
        day: 3,
        time: '09:30',
        title: '馬飼野牧場（まかいの牧場・綿羊產羔期親子放電）',
        category: '親子景點',
        address: '静岡県富士宮市内野1327-1',
        mapCode: '161 004 510*15',
        lat: 35.3676,
        lng: 138.5877,
        parking: '免費大型平面停車場（VACILANDO 出發約 20 分）',
        businessHours: '09:30–17:30（3/21 起延長至 17:30）',
        closedDays: '12/1–3/20 週三四休（3/22 週一正常營業）',
        carolTip: '車程 20 分；大人 ¥1,200、兩寶免費，1–3 月綿羊產羔期超療癒',
        notes: '園區寬敞可推車、有餵小羊與富士山打卡點；設施內備有育嬰室與尿布台。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d3_2',
        day: 3,
        time: '12:30',
        title: '金山テラス（ふもとっぱら場內富士山景觀咖啡午餐）',
        category: '親子美食',
        address: '静岡県富士宮市麓156 ふもとっぱら場內',
        mapCode: '161 063 142*66',
        lat: 35.3999,
        lng: 138.5629,
        parking: '非露營客「テラスのみ利用」停車 2 小時 ¥500（牧場出發約 10 分）',
        businessHours: '10:00–17:00（餐點最後點餐 L.O. 14:00）',
        closedDays: '依ふもとっぱら官網公告',
        lastOrderOrEntry: '餐點 L.O. 14:00',
        reservationRequired: '出發前向官網確認非露營客日歸入場規定',
        aiStatus: 'warn',
        statusReason: '餐點最後點餐 14:00，且出發前需確認非露營客日歸入場方式',
        carolTip: '餐點 L.O. 14:00！停車 2h ¥500，行前確認日歸入場',
        notes: '牧場開車 10 分鐘即達，直面巨大富士山景觀露台用餐！務必在 14:00 前點餐。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d3_3',
        day: 3,
        time: '15:30',
        title: '返回 VACILANDO（富士ヶ嶺）悠閒休息＆晚餐自炊',
        category: '住宿休息',
        address: '山梨県南都留郡富士河口湖町富士ヶ嶺1110-78',
        mapCode: '161 063 412*55',
        lat: 35.4295,
        lng: 138.6062,
        parking: '別墅免費停車',
        businessHours: '全天',
        closedDays: '無',
        carolTip: '別墅第 2 晚，回程輕鬆煮晚餐陪 Elio＆Milo 玩',
        notes: '早點回別墅讓兩個寶寶午睡、洗澡與吃晚餐，晚上順便打包明天「山中湖一晚小包」。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // ==================== Day 4 (3/23 二・自駕) ====================
      {
        id: 'itin_2027_d4_1',
        day: 4,
        time: '10:00',
        title: 'VACILANDO 悠閒早晨＆14:00 退房',
        category: '住宿休息',
        address: '山梨県南都留郡富士河口湖町富士ヶ嶺1110-78',
        mapCode: '161 063 412*55',
        lat: 35.4295,
        lng: 138.6062,
        parking: '別墅免費停車',
        businessHours: '14:00 退房',
        closedDays: '無',
        carolTip: '14:00 才退房，早上完全不用趕！先整理好山中湖「一晚小包」',
        notes: '早上可慢慢吃早餐、收拾行李與讓寶寶睡早覺，14:00 準時退房出發。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d4_2',
        day: 4,
        time: '14:30',
        title: '鳴沢村活き活き広場（下午順光拍富士山＆幼兒放電）',
        category: '親子景點',
        address: '山梨県南都留郡鳴沢村8531-45（道の駅なるさわ旁）',
        mapCode: '161 183 310*28',
        lat: 35.4832,
        lng: 138.6989,
        parking: '免費大型停車場（VACILANDO 出發約 20 分）',
        businessHours: '開放空間（道の駅 09:00–18:00）',
        closedDays: '無',
        carolTip: '車程 20 分，14:30–16:00 順光拍富士山；旁有道の駅なるさわ可補給',
        notes: '免費大草皮開放空間非常適合 Elio 奔跑放電！旁邊道の駅なるさわ有乾淨廁所、尿布台與輕食補給。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d4_3',
        day: 4,
        time: '16:30',
        title: '山中湖住宿入住＆傍晚湖邊散步看夕陽',
        category: '住宿休息',
        address: '山梨県南都留郡山中湖村平野／旭日丘周邊',
        mapCode: '161 134 260*55',
        lat: 35.4242,
        lng: 138.9025,
        parking: '住宿免費停車（鳴沢出發約 25 分）',
        businessHours: '15:00 入住',
        closedDays: '無',
        carolTip: '車程 25 分；只住 1 晚用「一晚小包」免開大箱，傍晚散步看夕陽',
        notes: '建議選平野或旭日丘一帶、步行可達湖畔。傍晚氣溫降很快，給雙寶穿好防風外套＋推車毛毯。',
        tags: { nursingRoom: false, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // ==================== Day 5 (3/24 三・自駕→橫濱還車) ====================
      {
        id: 'itin_2027_d5_1',
        day: 5,
        time: '09:00',
        title: '山中湖早晨湖邊散步 → 10:30 退房出發',
        category: '親子景點',
        address: '山梨県南都留郡山中湖村平野（山中湖湖畔）',
        mapCode: '161 134 260*55',
        lat: 35.4242,
        lng: 138.9025,
        parking: '湖畔免費停車',
        businessHours: '全天開放',
        closedDays: '無',
        carolTip: '清晨 0–5°C 留意保暖與路面結霜；10:30 出發開 30 分就到美術館',
        notes: '早上湖面最平靜，有機會看到逆富士與天鵝；10:30 退房往御殿場只需 30 分鐘。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: false, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d5_2',
        day: 5,
        time: '11:00',
        title: '富士山木のおもちゃ美術館（御殿場・富士山樹空の森內）',
        category: '親子景點',
        address: '静岡県御殿場市印野1388-1（富士山樹空の森內）',
        mapCode: '50 385 740*11',
        lat: 35.3183,
        lng: 138.8622,
        parking: '樹空の森免費大型停車場（山中湖出發約 30 分）',
        businessHours: '10:00–16:00（15:30 最後入館）',
        closedDays: '每週二休館（3/24 週三正常營業！）',
        lastOrderOrEntry: '15:30 最後入館',
        reservationRequired: '建議事先於 Asoview 線上購票（1 歲以上收費：Elio 需票、Milo 免費）',
        aiStatus: 'ok',
        statusReason: '每週二休館，3/24（週三）正常營業且平日可再入館',
        carolTip: '週二休館，今日週三營業！Asoview 先買票（Elio 需票、Milo 免費），15:30 最後入館',
        notes: '全木質溫潤親子空間，非常適合 1 歲多與 7 個月雙寶！平日可當日再入館，館內有完善哺乳室、尿布台與熱水。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d5_3',
        day: 5,
        time: '14:15',
        title: '橫濱・根岸森林公園賞櫻（染井吉野櫻先看花況）',
        category: '親子景點',
        address: '神奈川県横浜市中区根岸台1-3',
        mapCode: '8 587 424*28',
        lat: 35.4241,
        lng: 139.6356,
        parking: '公園收費停車場（櫻花季易滿，若客滿改 3/26 搭計程車再訪）',
        businessHours: '公園全天開放（停車場 05:30–22:00）',
        closedDays: '無',
        aiStatus: 'warn',
        statusReason: '3/24 可能約五分開且櫻花季午後車位易滿，3/26 保留計程車再訪備案',
        carolTip: '美術館開過來約 1h15m；若停車場滿或尚未滿開，3/26 搭計程車 15 分再來',
        notes: '寬闊草皮與滿山染井吉野櫻超好拍，推車可沿外圍緩坡輕鬆推。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d5_4',
        day: 5,
        time: '16:45',
        title: 'OMO5 横浜馬車道下行李入住 → 橫濱門市異地還車',
        category: '自駕交通',
        address: '神奈川県横浜市中区北仲通5-57-2',
        mapCode: '8 647 851*44',
        lat: 35.4508,
        lng: 139.6365,
        parking: '飯店無專用停車場（先門口下行李＆家人入住，再開去橫濱門市還車）',
        businessHours: '15:00 入住（還車前加滿 Regular 油）',
        closedDays: '無',
        carolTip: 'OMO5 無停車場！先下行李給 Carol 與兩寶，再開去還車（之後 3 天不開車）',
        notes: '2026-01-15 新開幕，馬車道站 2a 出口直結，1F 就有 LINCOS 超市可買晚餐水果牛奶，房內有廚房與洗濯乾燥機可直接洗前幾天衣服！',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // ==================== Day 6 (3/25 四・橫濱電車／步行) ====================
      {
        id: 'itin_2027_d6_1',
        day: 6,
        time: '10:00',
        title: '橫濱麵包超人兒童博物館（日時指定 WEB 票）',
        category: '親子景點',
        address: '神奈川県横浜市西区みなとみらい6-2-9',
        mapCode: '',
        lat: 35.4646,
        lng: 139.6279,
        parking: '不開車：搭みなとみらい線（馬車道→新高島）或計程車約 6 分',
        businessHours: '2・3F 博物館 10:00–17:00／1F 免費商場 10:00–18:00',
        closedDays: '無（但 3F 部分區域 1/12–4/15 改裝關閉）',
        reservationRequired: '2027-02-25 10:00 JST 開賣日時指定票（Elio 需票 ¥2,200–2,800、Milo 免費）',
        aiStatus: 'warn',
        statusReason: '2027/1/12–4/15 期間 3F 寶寶區與體能區改裝關閉，2F 表演與 1F 照常、當日可再入館',
        carolTip: '3F 改裝至 4/15，2F 互動區與表演、1F 免費區照常；當日可再入館，停留抓 2–3 小時',
        notes: '上午入館玩 2F「みんなのまち」與看表演，順路步行 5–10 分看一下みなとみらい櫻花花況。育嬰室與調乳熱水極完善。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d6_2',
        day: 6,
        time: '13:00',
        title: '叙々苑 横浜スカイビル 28F（景觀燒肉午餐）',
        category: '親子美食',
        address: '神奈川県横浜市西区高島2-19-12 横浜スカイビル 28F',
        mapCode: '',
        lat: 35.4644,
        lng: 139.6248,
        parking: '由麵包超人博物館步行約 7 分（橫濱站東口直結）',
        businessHours: '11:30–22:00（商業午餐超值）',
        closedDays: '無',
        reservationRequired: '出發前 1 個月事先訂位，並詢問兒童椅／包廂',
        carolTip: '事先訂位＋確認兒童椅／包廂；與寶可夢中心同棟超順路',
        notes: '高樓層海景吃敘敘苑商業午餐，吃飽直接搭電梯下樓去 8F 寶可夢中心！',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d6_3',
        day: 6,
        time: '15:00',
        title: '寶可夢中心橫濱（Sky Building 8F）＆橫濱站周邊散步購物',
        category: '百貨購物',
        address: '神奈川県横浜市西区高島2-19-12 横浜スカイビル 8F（マルイシティ橫濱）',
        mapCode: '',
        lat: 35.4644,
        lng: 139.6248,
        parking: '同棟電梯直達 8F；結束搭電車或計程車回馬車道 OMO5',
        businessHours: '10:30–20:30',
        closedDays: '無',
        carolTip: '吃飽搭電梯下 8F 即達！商場內有育嬰室與尿布台',
        notes: '逛完寶可夢中心可順逛同區百貨與藥妝，累了直接叫計程車 8 分鐘回 OMO5 休息。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // ==================== Day 7 (3/26 五・橫濱電車／計程車) ====================
      {
        id: 'itin_2027_d7_1',
        day: 7,
        time: '10:00',
        title: '橫濱賞櫻彈性時段（根岸森林公園滿開備案／港未來散步）',
        category: '親子景點',
        address: '神奈川県横浜市中区根岸台1-3（或馬車道・櫻木町周邊）',
        mapCode: '',
        lat: 35.4241,
        lng: 139.6356,
        parking: '由 OMO5 搭計程車至根岸森林公園約 15 分（免找車位）',
        businessHours: '全天開放',
        closedDays: '無',
        carolTip: '3/26 較接近滿開！從飯店搭計程車 15 分直達根岸森林公園最輕鬆',
        notes: '若 3/24 花況僅五分開，今天早上趁人少搭計程車再訪根岸森林公園看滿開；若已滿足則改橫濱悠閒購物喝咖啡。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d7_2',
        day: 7,
        time: '13:30',
        title: '橫濱自由購物＆汽車道・さくら通り空中步道賞櫻',
        category: '百貨購物',
        address: '神奈川県横浜市中区新港・桜木町（汽車道＆さくら通り）',
        mapCode: '',
        lat: 35.4529,
        lng: 139.6347,
        parking: 'OMO5 步行至櫻木町站約 8 分，全程平緩好推推車',
        businessHours: '10:00–20:00',
        closedDays: '無',
        carolTip: '飯店走去櫻木町站 8 分；空中步道可俯瞰櫻花並木＋摩天輪＋日本丸',
        notes: '最後採買日！推薦逛 World Porters／紅磚倉庫／Landmark Plaza（皆有優質育嬰室與 70°C 調乳熱水），順便把戰利品收進大行李箱。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d7_3',
        day: 7,
        time: '17:00',
        title: 'カップヌードルミュージアムパーク（新港パーク・櫻花＋摩天輪黃金時刻）',
        category: '親子景點',
        address: '神奈川県横浜市中区新港2-7（座標 35.456411, 139.637854）',
        mapCode: '',
        lat: 35.456411,
        lng: 139.637854,
        parking: '由 OMO5 步行至櫻木町站 8 分接路線 A／或直接步行約 14 分',
        businessHours: '公園全天開放（3/26 日落約 17:50）',
        closedDays: '無',
        carolTip: 'Carol 指定必拍點！17:50 日落前後同時拍夕陽＋櫻花＋摩天輪點燈',
        notes: '在泡麵博物館西北側運河旁，隔水正對コスモクロック21摩天輪與園內櫻花。傍晚海風較涼，幫雙寶戴帽子與蓋推車毯。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // ==================== Day 8 (3/27 六・包車送機) ====================
      {
        id: 'itin_2027_d8_1',
        day: 8,
        time: '09:30',
        title: 'OMO5 退房 → 包車送機前往成田機場（車程約 90–120 分）',
        category: '自駕交通',
        address: '神奈川県横浜市中区北仲通5-57-2（飯店大廳上車）',
        mapCode: '',
        lat: 35.4508,
        lng: 139.6365,
        parking: '專車直達（Hiace＋2 張兒童座椅，預約價約 ¥23,000–32,000 起）',
        businessHours: '09:30 準時上車',
        closedDays: '無',
        carolTip: '09:30 出發、指定 Hiace＋雙汽座，直達成田機場免搬行李轉車',
        notes: '退房前確認 1F LINCOS 買好車上給 Elio 吃的小點心與水，檢查護照與免稅單據。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_2027_d8_2',
        day: 8,
        time: '13:45',
        title: '成田機場起飛返台（NRT → TPE）',
        category: '自駕交通',
        address: '千葉県成田市古込1-1 成田國際機場',
        mapCode: '',
        lat: 35.772,
        lng: 140.3929,
        parking: '航廈出發層下車',
        businessHours: '13:45 起飛（約 11:30 報到）',
        closedDays: '無',
        carolTip: '出境後有完善育嬰室與調乳熱水，登機前幫兩寶換好尿布',
        notes: '起飛降落時準備奶瓶／水杯或安撫奶嘴幫 Milo 與 Elio 緩解耳壓，平安回家！',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      }
    ],

    mapPins: [
      {
        id: 'pin_2027_nrt',
        name: '成田國際機場（NRT・取還機＆起降）',
        category: 'want',
        lat: 35.772,
        lng: 140.3929,
        mapCode: '137 645 362*22',
        address: '千葉県成田市古込1-1',
        notes: '3/20 14:20 抵達取車開往幕張（45 分）；3/27 13:45 回程起飛。',
        sos: { hasNursingRoom: true, hasHotWater70: true, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '各航廈出入境與登機門旁皆有獨立育嬰室＋70°C 調乳熱水（爸爸可進換尿布區）' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_costco',
        name: '好市多幕張倉庫店（Costco Makuhari）',
        category: 'baby_shop',
        lat: 35.6568,
        lng: 140.0249,
        mapCode: '6 520 744*36',
        address: '千葉県千葉市美浜区豊砂1-4',
        notes: '台灣好市多會員卡通用！買 VACILANDO 別墅 BBQ 肉類、麵包、飲料大包裝。',
        sos: { hasNursingRoom: false, hasHotWater70: false, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '賣場出口洗手間附尿布台；鄰近 AEON Mall 幕張新都心有超大育嬰室與 70°C 熱水' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_harumeki',
        name: '南足柄・一ノ堰ハラネ／春木径（春めき桜）',
        category: 'recommended',
        lat: 35.3186,
        lng: 139.1045,
        mapCode: '57 260 510*15',
        address: '神奈川県南足柄市怒田・狩川沿い',
        notes: 'Day 2（3/21）條件式早櫻賞花點：花況好＋天氣好才繞過去停 45–60 分（多開約 1 小時）。',
        sos: { hasNursingRoom: false, hasHotWater70: false, hasDiaperTable: false, dadCanEnter: false, hasCleanToilet: true, floorNote: '賞花期間設臨時廁所；熱水與育嬰室建議在沿途高速公路 SA（海老名／足柄）先處理' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_vacilando',
        name: 'VACILANDO 富士ヶ嶺（一棟貸し別荘・Day 2–3）',
        category: 'hotel',
        lat: 35.4295,
        lng: 138.6062,
        mapCode: '161 063 412*55',
        address: '山梨県南都留郡富士河口湖町富士ヶ嶺1110-78',
        notes: '3/21 10:00 入住 ～ 3/23 14:00 退房。3 房 120㎡、廚房＋BBQ＋免費停車。',
        sos: { hasNursingRoom: true, hasHotWater70: true, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '包棟別墅附完整廚房與熱水，隨時泡奶加熱副食品最自在' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_ogino',
        name: 'OGINO 河口湖店（採買生鮮・副食品・尿布）',
        category: 'baby_shop',
        lat: 35.4926,
        lng: 138.7605,
        mapCode: '161 241 620*41',
        address: '山梨県南都留郡富士河口湖町船津545-3',
        notes: '去 VACILANDO 途中必逛！一次補齊蔬菜、牛奶、草莓、袋裝副食品與尿布。',
        sos: { hasNursingRoom: false, hasHotWater70: false, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '1F 賣場洗手間附尿布台，旁有西松屋與 Welcia 藥妝' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_makaino',
        name: '馬飼野牧場（まかいの牧場・Day 3）',
        category: 'family_spot',
        lat: 35.3676,
        lng: 138.5877,
        mapCode: '161 004 510*15',
        address: '静岡県富士宮市内野1327-1',
        notes: '9:30–17:30，兩寶免費，1–3 月綿羊產羔期！離 VACILANDO 僅 20 分。',
        sos: { hasNursingRoom: true, hasHotWater70: true, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '牧場入場處與休憩屋內設有哺乳室、尿布台與泡奶熱水' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_kanayama',
        name: '金山テラス（ふもとっぱら・Day 3 午餐）',
        category: 'restaurant',
        lat: 35.3999,
        lng: 138.5629,
        mapCode: '161 063 142*66',
        address: '静岡県富士宮市麓156',
        notes: '10:00–17:00，餐點 L.O. 14:00！停車 2h ¥500，出發前確認日歸入場規定。',
        sos: { hasNursingRoom: false, hasHotWater70: false, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '露營場中央管理棟與餐廳旁有多功能洗手間（較空曠偏涼，建議保溫瓶自備熱水）' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_narusawa',
        name: '鳴沢村活き活き広場＆道の駅なるさわ（Day 4）',
        category: 'family_spot',
        lat: 35.4832,
        lng: 138.6989,
        mapCode: '161 183 310*28',
        address: '山梨県南都留郡鳴沢村8531-45',
        notes: 'Day 4 14:30–16:00 順光拍富士山＋免費草皮放電，鄰近道の駅可吃點心。',
        sos: { hasNursingRoom: true, hasHotWater70: true, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '道の駅なるさわ 1F 設有 24H 乾淨廁所、尿布台與休息區熱水' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_yamanakako',
        name: '山中湖 平野の浜＆湖畔住宿區（Day 4）',
        category: 'hotel',
        lat: 35.4242,
        lng: 138.9025,
        mapCode: '161 134 260*55',
        address: '山梨県南都留郡山中湖村平野',
        notes: 'Day 2 直達可順停 20 分拍富士山；Day 4 住 1 晚看夕陽與清晨散步（用一晚小包）。',
        sos: { hasNursingRoom: false, hasHotWater70: false, hasDiaperTable: false, dadCanEnter: false, hasCleanToilet: true, floorNote: '湖畔公廁較簡易，育嬰室與熱水在住宿房內處理最舒適' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_toymuseum',
        name: '富士山木のおもちゃ美術館（Day 5・御殿場）',
        category: 'family_spot',
        lat: 35.3183,
        lng: 138.8622,
        mapCode: '50 385 740*11',
        address: '静岡県御殿場市印野1388-1（富士山樹空の森內）',
        notes: '10:00–16:00（15:30 最後入館），每週二休館（3/24 週三營業）；Asoview 先買票，Elio 需票、Milo 免費。',
        sos: { hasNursingRoom: true, hasHotWater70: true, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '館內專設親子哺乳室、尿布台、調乳熱水與寶寶爬行空間（設施極新）' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_chichibunomiya',
        name: '御殿場 秩父宮記念公園（枝垂櫻加碼選項）',
        category: 'recommended',
        lat: 35.2913,
        lng: 138.9472,
        mapCode: '50 347 166*22',
        address: '静岡県御殿場市東田中1507-7',
        notes: '若 2027 花期偏早，Day 5 逛完木頭美術館可順路加碼看古民家枝垂櫻。',
        sos: { hasNursingRoom: false, hasHotWater70: false, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '管理棟旁無障礙廁所附尿布台' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_negishi',
        name: '橫濱・根岸森林公園（Day 5 & Day 7 主場賞櫻）',
        category: 'family_spot',
        lat: 35.4241,
        lng: 139.6356,
        mapCode: '8 587 424*28',
        address: '神奈川県横浜市中区根岸台1-3',
        notes: '染井吉野櫻名所！3/24 先看花況、3/26 較近滿開可從 OMO5 搭計程車 15 分再訪。',
        sos: { hasNursingRoom: false, hasHotWater70: false, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '森林咖啡屋與園區洗手間附尿布台，建議自備 70°C 保溫瓶' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_omo5',
        name: 'OMO5 横浜馬車道 by 星野リゾート（Day 5–7）',
        category: 'hotel',
        lat: 35.4508,
        lng: 139.6365,
        mapCode: '8 647 851*44',
        address: '神奈川県横浜市中区北仲通5-57-2',
        notes: '馬車道站 2a 出口直結、1F 有 LINCOS 超市、全房型附廚房與洗烘衣機（無停車場）。',
        sos: { hasNursingRoom: true, hasHotWater70: true, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '房內附完整廚房、快煮壺、洗烘衣機與浴廁分離洗い場，帶雙寶住超舒服' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_anpanman',
        name: '橫濱麵包超人兒童博物館（Day 6）',
        category: 'family_spot',
        lat: 35.4646,
        lng: 139.6279,
        mapCode: '8 737 224*55',
        address: '神奈川県横浜市西区みなとみらい6-2-9',
        notes: '2027-02-25 10:00 JST 搶 3/25 日時指定票！3F 改裝至 4/15，2F 與 1F 照常、當日可再入館。',
        sos: { hasNursingRoom: true, hasHotWater70: true, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '1F 商場與 2F 館內皆有頂級育嬰室、70°C 調乳機、尿布台（爸爸可進）與幼兒廁所' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_skybuilding',
        name: '橫濱 Sky Building（叙々苑 28F・寶可夢中心 8F）',
        category: 'mall',
        lat: 35.4644,
        lng: 139.6248,
        mapCode: '8 737 188*22',
        address: '神奈川県横浜市西区高島2-19-12',
        notes: 'Day 6 午餐 28F 叙々苑＋下午 8F 寶可夢中心橫濱，同棟電梯直達不吹風。',
        sos: { hasNursingRoom: true, hasHotWater70: true, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: 'マルイシティ橫濱 4F／8F 設有獨立育嬰室、調乳熱水與乾淨廁所' },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_2027_shinko',
        name: 'カップヌードルミュージアムパーク（新港パーク・摩天輪櫻花）',
        category: 'want',
        lat: 35.456411,
        lng: 139.637854,
        mapCode: '',
        address: '神奈川県横浜市中区新港2-7（35.456411, 139.637854）',
        notes: 'Carol 指定必拍點！Day 7（3/26）17:50 日落黃金時刻拍櫻花＋摩天輪點燈，順走汽車道與さくら通り。',
        sos: { hasNursingRoom: true, hasHotWater70: true, hasDiaperTable: true, dadCanEnter: true, hasCleanToilet: true, floorNote: '緊鄰泡麵博物館與橫濱 Hammerhead（館內 1F/2F 有五星級育嬰室與 70°C 熱水）' },
        updatedAt: ts,
        deleted: false
      }
    ],

    accommodation: [
      {
        id: 'hotel_makuhari',
        name: '幕張 Airbnb（海濱幕張周邊）',
        jpName: '海浜幕張エリア Airbnb',
        nights: 'Day 1（3/20–3/21・1 晚）',
        stayHint: '成田開車 45 分即達・隔天早起逛好市多幕張超順',
        bookingRef: '待填入訂房編號',
        checkIn: '2027-03-20 16:00',
        checkOut: '2027-03-21 09:30',
        freeCancelDate: '2027-03-10',
        address: '千葉県千葉市美浜区（待補房東確切地址）',
        phone: '',
        mapCode: '',
        wifiSsid: '',
        wifiPass: '',
        facilities: {
          pool: false,
          onsen: false,
          laundry: true,
          babyCrib: false,
          bedGuard: false,
          babyTub: false,
          sterilizer: false,
          kettleMicrowave: true
        },
        nearby5min: {
          convenience: '海濱幕張站周邊 24H 便利商店（步行／開車 3 分）',
          supermarket: '好市多幕張倉庫店＆AEON Mall 幕張新都心（開車 5 分）',
          parking: '確認房東提供之免費停車格或鄰近平面停車場',
          pediatric: '千葉市立海浜病院 夜間急診（開車 8 分）'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'hotel_vacilando',
        name: 'VACILANDO（富士ヶ嶺 一棟貸し別荘）',
        jpName: 'VACILANDO 富士ヶ嶺（貸別荘）',
        nights: 'Day 2 – Day 4（3/21–3/23・2 晚）',
        stayHint: '10:00 入住 / 14:00 退房・3 房 120㎡ 廚房＋BBQ・免費停車',
        bookingRef: '已確認（補填訂房編號）',
        checkIn: '2027-03-21 10:00',
        checkOut: '2027-03-23 14:00',
        freeCancelDate: '2027-03-07',
        address: '山梨県南都留郡富士河口湖町富士ヶ嶺1110-78',
        phone: '',
        mapCode: '161 063 412*55',
        wifiSsid: '',
        wifiPass: '',
        facilities: {
          pool: false,
          onsen: false,
          laundry: true,
          babyCrib: false,
          bedGuard: false,
          babyTub: false,
          sterilizer: false,
          kettleMicrowave: true
        },
        nearby5min: {
          convenience: '抵達前先在富士吉田／河口湖沿線補給（別墅周圍較靜謐）',
          supermarket: 'OGINO 河口湖店＆MaxValu 富士河口湖店（入住前先買齊 BBQ 食材）',
          parking: '別墅專屬免費停車（門口卸貨好市多大採買超輕鬆）',
          pediatric: '富士吉田市立醫院 夜間急診（開車約 25 分・0555-22-4111）'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'hotel_yamanakako',
        name: '山中湖湖畔住宿（平野／旭日丘一帶）',
        jpName: '山中湖 平野・旭日丘エリア宿泊',
        nights: 'Day 4 – Day 5（3/23–3/24・1 晚）',
        stayHint: '只住 1 晚・準備「一晚小包」減少開箱・步行可達湖畔',
        bookingRef: '待選定填入',
        checkIn: '2027-03-23 16:00',
        checkOut: '2027-03-24 10:30',
        freeCancelDate: '2027-03-14',
        address: '山梨県南都留郡山中湖村平野／旭日丘（待選定地址）',
        phone: '',
        mapCode: '161 134 260*55',
        wifiSsid: '',
        wifiPass: '',
        facilities: {
          pool: false,
          onsen: true,
          laundry: false,
          babyCrib: false,
          bedGuard: false,
          babyTub: false,
          sterilizer: false,
          kettleMicrowave: true
        },
        nearby5min: {
          convenience: '7-Eleven 山中湖平野店（開車 3 分，24H）',
          supermarket: 'OGINO 山中湖店（開車 6 分）',
          parking: '住宿免費平面停車（隔天往御殿場木頭美術館僅 30 分）',
          pediatric: '富士吉田市立醫院 夜間急診（開車 20 分・0555-22-4111）'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'hotel_omo5',
        name: 'OMO5 横浜馬車道 by 星野リゾート',
        jpName: 'OMO5横浜馬車道 by 星野リゾート',
        nights: 'Day 5 – Day 8（3/24–3/27・3 晚）',
        stayHint: '馬車道站 2a 直結・全房型廚房＆洗烘衣機・1F LINCOS 超市・無停車場',
        bookingRef: '待訂房填入（預約免費嬰兒床）',
        checkIn: '2027-03-24 15:00',
        checkOut: '2027-03-27 09:30',
        freeCancelDate: '2027-03-17',
        address: '神奈川県横浜市中区北仲通5-57-2',
        phone: '',
        mapCode: '8 647 851*44',
        wifiSsid: '',
        wifiPass: '',
        facilities: {
          pool: false,
          onsen: false,
          laundry: true,
          babyCrib: true,
          bedGuard: false,
          babyTub: false,
          sterilizer: false,
          kettleMicrowave: true
        },
        nearby5min: {
          convenience: '馬車道站直結 24H 便利商店（電梯下樓 1 分鐘）',
          supermarket: '同棟 1F「LINCOS 橫濱北仲店」精品超市（買牛奶水果副食品超近！）',
          parking: '飯店無專用停車場（3/24 抵達即於橫濱異地還車，3/27 改搭包車送機）',
          pediatric: '橫濱市夜間急病中心・櫻木町站旁（步行／計程車 5 分・045-212-3535）'
        },
        updatedAt: ts,
        deleted: false
      }
    ],

    restaurants: [
      {
        id: 'rest_2027_1',
        name: '叙々苑 横浜スカイビル 28F',
        area: '橫濱站東口（Day 6）',
        mustOrder: '商業午餐燒肉套餐（CP 值最高）、壺漬牛五花、石鍋拌飯',
        queueTip: '出發前 1 個月務必事先訂位，並主動備註帶 2 位幼童（詢問兒童椅或包廂）；與 8F 寶可夢中心同棟！',
        mapCode: '8 737 188*22',
        address: '神奈川県横浜市西区高島2-19-12 横浜スカイビル 28F',
        favorite: true,
        tags: ['兒童餐椅', '榻榻米／包廂', '推車可入內', '免久候'],
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'rest_2027_2',
        name: '金山テラス（ふもとっぱら場內咖啡）',
        area: '朝霧高原・富士ヶ嶺（Day 3）',
        mustOrder: '鹿肉漢堡／高原豬肉料理、富士山景觀露台咖啡與甜點',
        queueTip: '餐點最後點餐 L.O. 14:00！務必 12:30–13:00 前抵達點餐；出發前確認非露營客日歸入場方式。',
        mapCode: '161 063 142*66',
        address: '静岡県富士宮市麓156 ふもとっぱら場內',
        favorite: true,
        tags: ['附設停車場', '推車可入內'],
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'rest_2027_3',
        name: '道の駅なるさわ 輕食＆在地餐飲',
        area: '鳴沢村（Day 4）',
        mustOrder: '鳴沢高原霜淇淋、手作飯糰、烏龍麵（方便分給 Elio 吃）',
        queueTip: '緊鄰鳴沢村活き活き広場，14:30 拍完順光富士山可直接補給點心與換尿布。',
        mapCode: '161 183 310*28',
        address: '山梨県南都留郡鳴沢村8531-45',
        favorite: false,
        tags: ['兒童餐椅', '附設停車場', '推車可入內', '有兒童餐', '免久候'],
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'rest_2027_4',
        name: '麵包超人博物館 1F 美食廣場＆果醬爺爺麵包工場',
        area: '橫濱港未來（Day 6）',
        mustOrder: '角色造型麵包（麵包超人紅豆、細菌人）、兒童烏龍麵餐',
        queueTip: '1F 免費商場區 10:00 營業，建議上午玩完 2F 前先買好造型麵包當 Elio 點心！',
        mapCode: '8 737 224*55',
        address: '神奈川県横浜市西区みなとみらい6-2-9',
        favorite: true,
        tags: ['兒童餐椅', '推車可入內', '有兒童餐'],
        updatedAt: ts,
        deleted: false
      }
    ],

    shoppingPlaces: [
      {
        id: 'shop_2027_1',
        name: '好市多幕張倉庫店（Costco Makuhari）',
        type: '大包裝採買（Day 1 晚 / Day 2 早）',
        area: '海濱幕張',
        nursingGrade: '★★★☆☆（賣場洗手間附尿布台；旁 AEON Mall 為五星級育嬰室）',
        hotWater: '建議於隔壁 AEON Mall 育嬰室裝 70°C 熱水',
        strollerRental: '賣場提供雙人兒童座位大型購物推車（Elio＋Milo 可坐）',
        taxFree: '台灣好市多實體／電子會員卡日本通用；部分商品無退稅',
        parkingRule: '附設大型免費停車場（週日 10:00 前到最順）',
        mapCode: '6 520 744*36',
        address: '千葉県千葉市美浜区豊砂1-4',
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'shop_2027_2',
        name: '富士吉田／河口湖超市（OGINO・MaxValu）',
        type: '生鮮＆副食品補給（Day 2）',
        area: '河口湖・富士吉田',
        nursingGrade: '★★★☆☆（賣場洗手間附尿布台）',
        hotWater: '無專設調乳機，請自備保溫瓶',
        strollerRental: '入口免費借用超市嬰兒推車',
        taxFree: '日常食品不退稅，鄰近藥妝店滿 ¥5,000 可退稅',
        parkingRule: '大型平面免費停車場',
        mapCode: '161 241 620*41',
        address: '山梨県南都留郡富士河口湖町船津545-3',
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'shop_2027_3',
        name: 'LINCOS 超市（OMO5 横浜馬車道 1F）',
        type: '飯店樓下生活補給（Day 5–7）',
        area: '橫濱馬車道',
        nursingGrade: '★★★★★（搭電梯直回飯店房間最方便）',
        hotWater: 'OMO5 全房型附廚房與快煮壺',
        strollerRental: '免租，自家推車電梯直下 1F',
        taxFree: '日常生鮮超市不退稅',
        parkingRule: '無需開車，住客電梯直達',
        mapCode: '8 647 851*44',
        address: '神奈川県横浜市中区北仲通5-57-2 1F',
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'shop_2027_4',
        name: '橫濱 Sky Building（寶可夢中心 8F）＆港未來商場',
        type: '親子百貨＆戰利品（Day 6–7）',
        area: '橫濱站・港未來',
        nursingGrade: '★★★★★（4F/8F 及 World Porters／Hammerhead 皆有頂級育嬰室）',
        hotWater: '70°C 調乳熱水機＋微波爐＋獨立哺乳間',
        strollerRental: '商場服務台提供免費推車租借',
        taxFree: '滿 ¥5,000 可於專櫃或退稅櫃檯辦理免稅',
        parkingRule: '橫濱期間不開車，馬車道／櫻木町電車與步行最順',
        mapCode: '8 737 188*22',
        address: '神奈川県横浜市西区高島2-19-12',
        updatedAt: ts,
        deleted: false
      }
    ],

    shoppingList: [
      { id: 'buy_2027_1', name: '【好市多幕張】BBQ 和牛／豬肉烤肉大包裝', category: '好市多幕張', qty: 2, priceJpy: 3500, bought: false, note: 'Day 2 晚餐 VACILANDO 別墅 BBQ（台灣會員卡通用）', updatedAt: ts, deleted: false },
      { id: 'buy_2027_2', name: '【好市多幕張】可頌／餐包＋瓶裝水與飲料箱', category: '好市多幕張', qty: 2, priceJpy: 1200, bought: false, note: 'Day 2–4 別墅早餐與車上補給', updatedAt: ts, deleted: false },
      { id: 'buy_2027_3', name: '【富士超市】新鮮蔬菜、牛奶、草莓、雞蛋、烤肉醬', category: '富士超市', qty: 1, priceJpy: 3500, bought: false, note: 'Ogino / MaxValu 一次買齊生鮮食材', updatedAt: ts, deleted: false },
      { id: 'buy_2027_4', name: '【富士超市／藥妝】袋裝嬰兒副食品（Milo 7m＋Elio 調理包）', category: '寶寶補給', qty: 10, priceJpy: 160, bought: false, note: '日本當地買袋裝副食品，台灣行李可少帶', updatedAt: ts, deleted: false },
      { id: 'buy_2027_5', name: '【富士超市／藥妝】尿布（Elio 尺寸＋Milo 尺寸各 1 包）', category: '寶寶補給', qty: 2, priceJpy: 1580, bought: false, note: '當地買現拆現用，省行李箱空間', updatedAt: ts, deleted: false },
      { id: 'buy_2027_6', name: '【OMO5 1F LINCOS】橫濱 3 晚早餐水果、優格與鮮奶', category: '橫濱補給', qty: 1, priceJpy: 2000, bought: false, note: '3/24 入住後搭電梯下樓買', updatedAt: ts, deleted: false },
      { id: 'buy_2027_7', name: '【橫濱戰利品】麵包超人周邊＆寶可夢中心限定商品', category: '童裝戰利品', qty: 1, priceJpy: 8000, bought: false, note: 'Day 6 麵包超人 1F＋Sky Building 8F 寶可夢中心', updatedAt: ts, deleted: false }
    ],

    packingList: [
      // 自駕與出國證件
      { id: 'pack_2027_1', text: '一家四口護照正本（Elio、Milo 效期確認）', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_2', text: '台灣汽車駕照「正本」＋「日文譯本」（非國際駕照）', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_3', text: '台灣好市多會員卡（日本好市多幕張倉庫店通用！）', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_4', text: 'Visit Japan Web QR Code＋Asoview / 麵包超人門票截圖', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_5', text: '海外高回饋實體信用卡（好市多限 Mastercard／租車＆加油）＋日幣現金', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_6', text: '手機車用支架＆點菸器雙孔快充線（Day 1–5 自駕用）', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      // 雙寶專屬（Elio 1y11m + Milo 7m）
      { id: 'pack_2027_7', text: '【Milo 7m】奶粉分裝／Q 貝塊狀奶粉＋奶瓶 × 3＋保溫瓶（70°C 熱水）', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_8', text: '【雙寶尿布】搭機與前 1.5 天份（Elio＋Milo 兩種尺寸）＋屁屁膏＋濕紙巾', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_9', text: '推車＋防風保暖罩／雨罩（富士ヶ嶺清晨 0–5°C ＆ 橫濱海風必備）＋背巾（Milo 用）', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_10', text: '【雙寶保暖】發熱衣、刷毛中層、防風連帽羽絨外套、毛帽、推車小毛毯', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_11', text: '食物剪刀、矽膠圍兜 × 2、吸管水杯（Elio）、軟湯匙（Milo）', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_12', text: '雙寶常備藥（退燒藥水、耳溫槍、過敏藥、益生菌、保濕乳液）', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_13', text: '車上＆飛機安撫組（貼紙書、小車、米餅、安撫巾、奶嘴夾）', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      // 共同必帶（針對 4 次換宿與別墅／OMO5 洗衣）
      { id: 'pack_2027_14', text: '【換宿神器】「一晚小包」輕便手提袋（Day 1 幕張＆Day 4 山中湖免開大行李箱！）', category: 'shared', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_15', text: '洗衣球 5–6 顆（VACILANDO 與 OMO5 全房型附洗濯乾燥機，衣物帶 4 天份即可）', category: 'shared', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_16', text: '保冷袋／大容量折疊購物袋（好市多幕張＋Ogino 買生鮮食材搬進別墅用）', category: 'shared', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_17', text: '日本 eSIM 確認、行動電源、輕便折疊傘與暖暖包', category: 'shared', checked: false, updatedAt: ts, deleted: false },
      // 老公
      { id: 'pack_2027_18', text: '太陽眼鏡（富士山晴天自駕防眩光）、防風外套、好走防滑鞋', category: 'husband', checked: false, updatedAt: ts, deleted: false },
      // 老婆
      { id: 'pack_2027_19', text: '高保濕保養品、護唇膏、護手霜＋好搭拍櫻花的淺色防風外套', category: 'wife', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2027_20', text: '隨身斜背媽媽包（放護照、雙寶濕紙巾、手機與會員卡）', category: 'wife', checked: false, updatedAt: ts, deleted: false }
    ],

    smartPackingDismissed: [],
    routePlanner: createDemoRoutePlanner(ts),
    integrations: loadLocalIntegrations(),
    sakuraTracker: createDefaultSakuraTracker(ts),
    preferences: createDefaultPreferences(ts)
  };
}

/**
 * 產生「2027 富士・橫濱」真實條件式預排決策分支（Day 2 南足柄早櫻 vs 直達；Day 5/7 橫濱賞櫻彈性）
 */
export function createDemoRoutePlanner(ts = nowIso()) {
  return {
    id: 'planner_main',
    updatedAt: ts,
    appliedLabel: 'Day 2 採買直達 VACILANDO (Plan A) ＋ 橫濱彈性賞櫻 (Plan A)',
    appliedAt: ts,
    trunkTitle: 'Day 1 成田抵幕張 → Day 3–4 富士ヶ嶺＆山中湖固定動線',
    trunkSubtitle: '3/20 成田取車住幕張；核心彈性在「Day 2 是否繞南足柄早櫻」與「Day 5/7 橫濱＆御殿場賞櫻節奏」',
    branches: [
      {
        id: 'branch_day2_sakura',
        afterDay: 1,
        targetDays: [2],
        decisionTitle: 'Day 2（3/21 日）南足柄早櫻條件式決策',
        decisionSubtitle: '出發前依 3/15 櫻花總結與當日天氣二選一：花況好＋晴天就繞南足柄，否則直達 VACILANDO',
        selectedPlanId: 'plan_d2_direct',
        updatedAt: ts,
        deleted: false,
        plans: [
          {
            id: 'plan_d2_direct',
            code: 'Plan A',
            title: '🛒 好市多採買直達 VACILANDO（輕鬆 3h）',
            badge: '花況普通／陰雨首選',
            colorTag: '#E8927C',
            days: [2],
            downstreamPath: '好市多幕張 → 富士超市買生鮮 → 平野の浜停 20 分 → 13:00–14:00 入住別墅午睡＆BBQ',
            summary: '總車程約 3 小時最輕鬆！10:00 逛完好市多直奔富士山，下午有充裕時間在 120㎡ 別墅讓雙寶午睡與從容 BBQ。',
            updatedAt: ts,
            items: [
              {
                day: 2, time: '09:30', title: '好市多幕張倉庫店（採買別墅 BBQ 肉類、麵包、飲料）', category: '母嬰採買',
                address: '千葉県千葉市美浜区豊砂1-4 コストコ幕張倉庫店', mapCode: '6 520 744*36', lat: 35.6568, lng: 140.0249,
                parking: '好市多免費大型停車場',
                carolTip: '台灣好市多卡通用；買肉／麵包／飲料大包裝，週日建議開門就進',
                notes: '台灣好市多會員卡可用，買大包裝肉類麵包與飲料。',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '12:30', title: '富士吉田／河口湖超市採買（Ogino・MaxValu）＋順停平野の浜', category: '母嬰採買',
                address: '山梨県南都留郡富士河口湖町船津545-3', mapCode: '161 241 620*41', lat: 35.4926, lng: 138.7605,
                parking: '大型免費平面停車場',
                carolTip: '幕張直達約 3h；買蔬菜／牛奶／袋裝副食品／尿布，順停平野の浜 20 分',
                notes: '直達路線會經過山中湖，順停平野の浜 20 分拍富士山。',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '14:00', title: 'VACILANDO（富士ヶ嶺）一棟貸し別荘入住・午睡＆別墅 BBQ', category: '住宿休息',
                address: '山梨県南都留郡富士河口湖町富士ヶ嶺1110-78', mapCode: '161 063 412*55', lat: 35.4295, lng: 138.6062,
                parking: '別墅專屬免費停車位',
                carolTip: '10:00 起即可入住！下午在別墅安頓、午睡與準備 BBQ',
                notes: '3 房 120㎡ 附廚房與 BBQ 設備。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              }
            ]
          },
          {
            id: 'plan_d2_sakura',
            code: 'Plan B',
            title: '🌸 繞行南足柄賞春めき桜（晴天滿開限定）',
            badge: '花況好＋晴天切換',
            colorTag: '#7FA68A',
            days: [2],
            downstreamPath: '好市多幕張 → 南足柄春木径・幸せ道賞早櫻（45–60 分）→ 富士超市 → 16:30 抵 VACILANDO',
            summary: '出發前確認南足柄「春めき桜」滿開且晴天時切換！總車程約 4 小時，停 45–60 分鐘賞早櫻後經御殿場／山中湖前往別墅。',
            updatedAt: ts,
            items: [
              {
                day: 2, time: '09:30', title: '好市多幕張倉庫店（快買 BBQ 食材後即刻出發）', category: '母嬰採買',
                address: '千葉県千葉市美浜区豊砂1-4 コストコ幕張倉庫店', mapCode: '6 520 744*36', lat: 35.6568, lng: 140.0249,
                parking: '好市多免費大型停車場',
                carolTip: '若決定繞南足柄，建議 Day 1 傍晚先逛完或 10:00 準時快買',
                notes: '幕張→南足柄車程約 2h–2h20m，提早出發較不趕。',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '13:00', title: '南足柄・春木径・幸せ道／一ノ堰ハラネ（春めき桜賞花 45–60 分）', category: '親子景點',
                address: '神奈川県南足柄市怒田・狩川沿い（春木径・幸せ道）', mapCode: '57 260 510*15', lat: 35.3186, lng: 139.1045,
                parking: '賞櫻期間臨時停車場',
                carolTip: '3 月中下旬早開春めき櫻！停留 45–60 分，往 VACILANDO 再開約 1h50m',
                notes: '河岸一整排粉紅早開春めき桜！拍完照走御殿場→山中湖→富士吉田路線前往別墅。',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: false, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '16:00', title: '富士吉田／河口湖超市（Ogino）補生鮮 → 16:30 入住 VACILANDO', category: '住宿休息',
                address: '山梨県南都留郡富士河口湖町富士ヶ嶺1110-78', mapCode: '161 063 412*55', lat: 35.4295, lng: 138.6062,
                parking: '別墅專屬免費停車位',
                carolTip: '約 16:30 抵達別墅，晚餐直接用好市多＋超市食材輕鬆煮',
                notes: '抵達別墅已近傍晚，建議晚餐做簡易鍋物或快煎牛排。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              }
            ]
          }
        ]
      },
      {
        id: 'branch_yokohama_sakura',
        afterDay: 4,
        targetDays: [5, 7],
        decisionTitle: 'Day 5 & Day 7 橫濱／御殿場賞櫻彈性決策',
        decisionSubtitle: '依 2027 實際花期進度切換：標準版 vs. 花期偏早加碼御殿場秩父宮枝垂櫻＋3/26 根岸滿開再訪',
        selectedPlanId: 'plan_yk_standard',
        updatedAt: ts,
        deleted: false,
        plans: [
          {
            id: 'plan_yk_standard',
            code: 'Plan A',
            title: '🎡 標準版：3/24 根岸先看＋3/26 橫濱逛街＆新港摩天輪櫻花',
            badge: '目前主線',
            colorTag: '#E8927C',
            days: [5, 7],
            downstreamPath: 'Day 5 木頭美術館→根岸森林公園→OMO5還車 ｜ Day 7 橫濱購物→17:50 新港パーク摩天輪櫻花',
            summary: 'Day 5 先去根岸森林公園看花況，Day 7 依花況彈性決定是否再訪根岸，傍晚準時赴新港パーク拍黃金時刻摩天輪櫻花。',
            updatedAt: ts,
            items: [
              {
                day: 5, time: '09:00', title: '山中湖早晨湖邊散步 → 10:30 退房出發', category: '親子景點',
                address: '山梨県南都留郡山中湖村平野', mapCode: '161 134 260*55', lat: 35.4242, lng: 138.9025,
                parking: '湖畔免費停車', carolTip: '10:30 出發開 30 分就到木頭美術館',
                notes: '清晨散步看逆富士。', tags: { nursingRoom: false, hotWater70: false, diaperTable: false, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '11:00', title: '富士山木のおもちゃ美術館（御殿場・富士山樹空の森內）', category: '親子景點',
                address: '静岡県御殿場市印野1388-1', mapCode: '50 385 740*11', lat: 35.3183, lng: 138.8622,
                parking: '樹空の森免費停車場', businessHours: '10:00–16:00（15:30 最後入館）', closedDays: '每週二休館（今日週三營業）',
                carolTip: 'Asoview 先買票（Elio 需票、Milo 免費），15:30 最後入館',
                notes: '平日可再入館，全木質親子天堂。', tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '14:15', title: '橫濱・根岸森林公園賞櫻（染井吉野櫻先看花況）', category: '親子景點',
                address: '神奈川県横浜市中区根岸台1-3', mapCode: '8 587 424*28', lat: 35.4241, lng: 139.6356,
                parking: '公園收費停車場', aiStatus: 'warn', carolTip: '美術館開過來約 1h15m；若未滿開 3/26 搭計程車再來',
                notes: '先看五分開與草皮放電。', tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '16:45', title: 'OMO5 横浜馬車道下行李入住 → 橫濱門市異地還車', category: '自駕交通',
                address: '神奈川県横浜市中区北仲通5-57-2', mapCode: '8 647 851*44', lat: 35.4508, lng: 139.6365,
                parking: '飯店無專用停車場（先下行李再去還車）', carolTip: 'OMO5 無停車場！先下行李再開去還車',
                notes: '還車後 3 天改電車與計程車移動。', tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 7, time: '10:00', title: '橫濱賞櫻彈性時段（根岸森林公園滿開備案／港未來散步）', category: '親子景點',
                address: '神奈川県横浜市中区根岸台1-3', mapCode: '', lat: 35.4241, lng: 139.6356,
                parking: 'OMO5 搭計程車約 15 分', carolTip: '3/26 較接近滿開，搭計程車 15 分最省力',
                notes: '依 3/24 花況決定是否再訪根岸森林公園。', tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 7, time: '13:30', title: '橫濱自由購物＆汽車道・さくら通り空中步道賞櫻', category: '百貨購物',
                address: '神奈川県横浜市中区新港・桜木町', mapCode: '', lat: 35.4529, lng: 139.6347,
                parking: 'OMO5 步行至櫻木町站 8 分', carolTip: '空中步道俯瞰櫻花並木＋摩天輪＋日本丸',
                notes: '最後採買日＋整理行李。', tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 7, time: '17:00', title: 'カップヌードルミュージアムパーク（新港パーク・櫻花＋摩天輪黃金時刻）', category: '親子景點',
                address: '神奈川県横浜市中区新港2-7（35.456411, 139.637854）', mapCode: '', lat: 35.456411, lng: 139.637854,
                parking: '步行至櫻木町站 8 分接路線 A', carolTip: 'Carol 指定必拍點！17:50 日落拍夕陽＋櫻花＋摩天輪點燈',
                notes: '隔水正對コスモクロック21摩天輪。', tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              }
            ]
          },
          {
            id: 'plan_yk_earlybloom',
            code: 'Plan B',
            title: '🌸 滿開加碼版：Day 5 御殿場枝垂櫻＋Day 7 根岸滿開專場',
            badge: '花期偏早／3/26 衝滿開',
            colorTag: '#A882A6',
            days: [5, 7],
            downstreamPath: 'Day 5 木頭美術館→加碼御殿場秩父宮記念公園枝垂櫻→OMO5還車 ｜ Day 7 上午計程車直衝根岸滿開→新港摩天輪櫻花',
            summary: '若 2027 花期偏早，Day 5 順路多收御殿場秩父宮記念公園枝垂櫻（免趕橫濱停車），把根岸森林公園留到 3/26 上午搭計程車輕鬆拍滿開！',
            updatedAt: ts,
            items: [
              {
                day: 5, time: '10:30', title: '富士山木のおもちゃ美術館（御殿場・富士山樹空の森內）', category: '親子景點',
                address: '静岡県御殿場市印野1388-1', mapCode: '50 385 740*11', lat: 35.3183, lng: 138.8622,
                parking: '樹空の森免費停車場', carolTip: '提早半小時入館，留時間下午加碼看御殿場枝垂櫻',
                notes: '10:00 開館，Asoview 先買票。', tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '13:30', title: '【花期偏早加碼】御殿場 秩父宮記念公園（枝垂櫻名所）', category: '親子景點',
                address: '静岡県御殿場市東田中1507-7', mapCode: '50 347 166*22', lat: 35.2913, lng: 138.9472,
                parking: '公園專屬停車場（離木頭美術館約 15 分）', carolTip: '例年 3 月下旬～4 月上旬枝垂櫻！花期偏早時超值加碼',
                notes: '茅草古民家配滿開枝垂櫻超有日劇感。', tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '16:30', title: 'OMO5 横浜馬車道下行李入住 → 橫濱門市異地還車', category: '自駕交通',
                address: '神奈川県横浜市中区北仲通5-57-2', mapCode: '8 647 851*44', lat: 35.4508, lng: 139.6365,
                parking: '先下行李再去還車', carolTip: 'OMO5 無停車場，還車後輕鬆逛 1F LINCOS 超市',
                notes: '直接進市區還車免塞根岸停車場。', tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 7, time: '09:30', title: '橫濱・根岸森林公園滿開野餐賞櫻（計程車 15 分直達）', category: '親子景點',
                address: '神奈川県横浜市中区根岸台1-3', mapCode: '', lat: 35.4241, lng: 139.6356,
                parking: '由 OMO5 搭計程車 15 分，省去找停車位煩惱', carolTip: '上午 09:30 趁人少先拍滿開櫻花大草皮，在 1F LINCOS 買好野餐水果',
                notes: '3/26 滿開機率最高！帶野餐墊讓 Elio 與 Milo 在櫻花樹下吃點心。', tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 7, time: '14:00', title: '汽車道＆さくら通り空中步道＋港未來最後採買', category: '百貨購物',
                address: '神奈川県横浜市中区新港・桜木町', mapCode: '', lat: 35.4529, lng: 139.6347,
                parking: '步行／電車移動', carolTip: '順走櫻花並木與空中步道',
                notes: '採買伴手禮與藥妝。', tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 7, time: '17:00', title: 'カップヌードルミュージアムパーク（新港パーク・櫻花＋摩天輪黃金時刻）', category: '親子景點',
                address: '神奈川県横浜市中区新港2-7（35.456411, 139.637854）', mapCode: '', lat: 35.456411, lng: 139.637854,
                parking: '步行至櫻木町站 8 分接路線 A', carolTip: '17:50 日落拍櫻花＋摩天輪點燈，完美收官！',
                notes: 'Carol 指定必拍點（35.456411, 139.637854）。', tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              }
            ]
          }
        ]
      }
    ]
  };
}

export function createEmptyRoutePlanner(ts = nowIso()) {
  return {
    id: 'planner_main',
    updatedAt: ts,
    appliedLabel: '自訂路線',
    appliedAt: '',
    trunkTitle: 'Day 1 主幹出發',
    trunkSubtitle: '點擊下方新增分支節點，自由建立 Plan A / B / C / D… 多套行程方案！',
    branches: []
  };
}

/**
 * 將舊版 { plans: { A, B }, selectedPlan } 自動轉換為新版動態陣列 plans: [...] + selectedPlanId
 */
export function normalizeBranch(br, fallbackTs = nowIso()) {
  if (!br || typeof br !== 'object') return null;
  const targetDays = Array.isArray(br.targetDays) && br.targetDays.length > 0
    ? br.targetDays.map(Number).filter((n) => !Number.isNaN(n))
    : [Number(br.afterDay || 1) + 1];

  let plansArr = [];
  if (Array.isArray(br.plans)) {
    plansArr = br.plans.map((p, idx) => ({
      id: p.id || generateId('plan'),
      code: p.code || `Plan ${indexToPlanLetter(idx)}`,
      title: p.title || p.name || `方案 ${indexToPlanLetter(idx)}`,
      badge: p.badge || '',
      colorTag: p.colorTag || PLAN_COLOR_PALETTE[idx % PLAN_COLOR_PALETTE.length].hex,
      days: Array.isArray(p.days) && p.days.length > 0 ? p.days.map(Number) : [...targetDays],
      downstreamPath: p.downstreamPath || targetDays.map((d) => `Day ${d}`).join(' → '),
      summary: p.summary || '',
      items: Array.isArray(p.items) ? p.items : [],
      updatedAt: p.updatedAt || br.updatedAt || fallbackTs
    }));
  } else if (br.plans && typeof br.plans === 'object') {
    // Migration from v2 { A: {...}, B: {...} }
    const keys = Object.keys(br.plans);
    plansArr = keys.map((k, idx) => {
      const p = br.plans[k] || {};
      return {
        id: p.id || `${br.id || 'br'}_plan_${k.toLowerCase()}`,
        code: p.code || `Plan ${k}`,
        title: p.title || p.name || `方案 ${k}`,
        badge: p.badge || '',
        colorTag: p.colorTag || PLAN_COLOR_PALETTE[idx % PLAN_COLOR_PALETTE.length].hex,
        days: [...targetDays],
        downstreamPath: p.downstreamPath || targetDays.map((d) => `Day ${d}`).join(' → '),
        summary: p.summary || '',
        items: Array.isArray(p.items) ? p.items : [],
        updatedAt: p.updatedAt || br.updatedAt || fallbackTs
      };
    });
  }

  if (plansArr.length === 0) {
    plansArr = [
      {
        id: generateId('plan'),
        code: 'Plan A',
        title: '☀️ 預設方案 A',
        badge: '主路線',
        colorTag: PLAN_COLOR_PALETTE[0].hex,
        days: [...targetDays],
        downstreamPath: targetDays.map((d) => `Day ${d}`).join(' → '),
        summary: '',
        items: [],
        updatedAt: fallbackTs
      }
    ];
  }

  let selectedPlanId = br.selectedPlanId;
  if (!selectedPlanId && br.selectedPlan) {
    const legacyKey = String(br.selectedPlan).toUpperCase();
    const matched = plansArr.find(
      (p) => p.code.toUpperCase().endsWith(` ${legacyKey}`) || p.id.toUpperCase().endsWith(`_${legacyKey}`)
    );
    selectedPlanId = matched ? matched.id : plansArr[0].id;
  }
  if (!plansArr.some((p) => p.id === selectedPlanId)) {
    selectedPlanId = plansArr[0].id;
  }

  return {
    id: br.id || generateId('branch'),
    afterDay: Number(br.afterDay) || 1,
    targetDays,
    decisionTitle: br.decisionTitle || `Day ${Number(br.afterDay) || 1} 結束後・路線分岔點`,
    decisionSubtitle: br.decisionSubtitle || '',
    selectedPlanId,
    plans: plansArr,
    updatedAt: br.updatedAt || fallbackTs,
    deleted: !!br.deleted
  };
}

/**
 * 將目前預排樹枝圖各分支選中的動態方案（Plan A/B/C/D...）一鍵套用到正式行程
 */
export function applyRoutePlannerToItinerary(state) {
  const planner = state.routePlanner;
  if (!planner || !Array.isArray(planner.branches)) return { updatedDays: [], addedCount: 0 };

  const activeBranches = planner.branches
    .filter((b) => !b.deleted)
    .sort((a, b) => (Number(a.afterDay) || 0) - (Number(b.afterDay) || 0));

  if (activeBranches.length === 0) return { updatedDays: [], addedCount: 0 };

  const ts = nowIso();
  const affectedDays = new Set();
  const newItems = [];
  const labelParts = [];

  for (const br of activeBranches) {
    const chosen = getSelectedPlan(br);
    if (!chosen) continue;

    const cleanTitle = (chosen.title || chosen.code)
      .replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '')
      .slice(0, 10)
      .replace(/[（(\[「『\-—・：:\s]+$/, '');
    labelParts.push(`${cleanTitle} (${chosen.code})`);

    const days = Array.isArray(chosen.days) && chosen.days.length > 0
      ? chosen.days.map(Number)
      : (Array.isArray(br.targetDays) ? br.targetDays.map(Number) : []);
    days.forEach((d) => affectedDays.add(d));

    const planItems = Array.isArray(chosen.items) ? chosen.items : [];
    planItems.forEach((it) => {
      const dayNum = Number(it.day) || days[0] || (Number(br.afterDay) + 1);
      affectedDays.add(dayNum);
      newItems.push({
        id: generateId('itin'),
        day: dayNum,
        time: it.time || '10:00',
        title: it.title || '未命名行程',
        category: it.category || '親子景點',
        address: it.address || '',
        mapCode: it.mapCode || '',
        lat: typeof it.lat === 'number' ? it.lat : undefined,
        lng: typeof it.lng === 'number' ? it.lng : undefined,
        parking: it.parking || '',
        notes: it.notes || '',
        carolTip: it.carolTip || '',
        aiStatus: it.aiStatus || '',
        statusReason: it.statusReason || '',
        businessHours: it.businessHours || '',
        closedDays: it.closedDays || '',
        lastOrderOrEntry: it.lastOrderOrEntry || '',
        reservationRequired: it.reservationRequired || '',
        tags: {
          nursingRoom: !!it.tags?.nursingRoom,
          hotWater70: !!it.tags?.hotWater70,
          diaperTable: !!it.tags?.diaperTable,
          cleanToilet: !!it.tags?.cleanToilet,
          strollerFriendly: !!it.tags?.strollerFriendly
        },
        visited: false,
        updatedAt: ts,
        deleted: false
      });
    });
  }

  // 軟刪除受影響天數的舊行程，確保 Firebase LWW 雙端同步一致
  (state.itinerary || []).forEach((item) => {
    if (!item.deleted && affectedDays.has(Number(item.day))) {
      item.deleted = true;
      item.updatedAt = ts;
    }
  });

  state.itinerary.push(...newItems);
  planner.appliedLabel = labelParts.join(' ＋ ') || '已套用預排路線';
  planner.appliedAt = ts;
  planner.updatedAt = ts;

  return {
    updatedDays: Array.from(affectedDays).sort((a, b) => a - b),
    addedCount: newItems.length,
    appliedLabel: planner.appliedLabel
  };
}

/**
 * 產生清空後的空白新旅程範本
 */
export function createEmptyState() {
  const ts = nowIso();
  const startDate = addDaysStr(30);
  const endDate = addDaysStr(34);
  return {
    schemaVersion: SCHEMA_VERSION,
    isDemo: false,
    updatedAt: ts,
    exchangeRate: 0.215,
    tripInfo: {
      id: 'trip_main',
      title: '我的富士山親子自駕旅程',
      startDate,
      endDate,
      adults: 2,
      children: 1,
      childAgesNote: '',
      updatedAt: ts,
      selectedAirportRouteId: 'tsa_hnd',
      flightSearch: {
        from: 'TSA',
        to: 'HND',
        departDate: startDate,
        returnDate: endDate,
        adults: 2,
        children: 1,
        updatedAt: ts
      },
      flights: {
        updatedAt: ts,
        outbound: {
          flightNo: '',
          airline: '',
          date: startDate,
          departAirport: 'TSA 台北松山',
          arriveAirport: 'HND 東京羽田',
          departTime: '',
          arriveTime: '',
          terminal: '',
          checkinNote: '起飛前 2.5 小時開櫃',
          baggageAllowance: '',
          strollerNote: '可申請機邊託運（Gate Check）'
        },
        return: {
          flightNo: '',
          airline: '',
          date: endDate,
          departAirport: 'HND 東京羽田',
          arriveAirport: 'TSA 台北松山',
          departTime: '',
          arriveTime: '',
          terminal: '',
          checkinNote: '',
          baggageAllowance: '',
          strollerNote: ''
        }
      },
      airportTransfer: {
        updatedAt: ts,
        outbound: {
          booked: false,
          channel: '',
          deadlineDate: addDaysStr(14),
          pickupTime: '',
          pickupLocation: '',
          carSeatConfirmed: false,
          carSeatNote: '',
          luggageCount: '',
          driverName: '',
          driverPhone: '',
          plateNo: ''
        },
        return: {
          booked: false,
          channel: '',
          deadlineDate: addDaysStr(14),
          pickupTime: '',
          pickupLocation: '',
          carSeatConfirmed: false,
          carSeatNote: '',
          luggageCount: '',
          driverName: '',
          driverPhone: '',
          plateNo: ''
        }
      },
      carRental: {
        updatedAt: ts,
        company: '',
        carModel: '',
        pickupBranch: '',
        pickupTime: '',
        returnBranch: '',
        returnTime: '',
        freeCancelDate: '',
        fuelType: 'Regular 無鉛汽油（紅色油槍 ⛽）',
        etcNote: '',
        childSeatConfirmed: false,
        childSeatDetail: '',
        emergencyPhone: '',
        bookingRef: '',
        calendarEvents: {}
      },
      japanCharter: {
        updatedAt: ts,
        booked: false,
        date: '',
        pickupTime: '',
        pickupLocation: '',
        dropoffLocation: '',
        duration: '',
        estimatedCost: '',
        vehicleNote: '',
        deadlineDate: '',
        channel: '',
        driverName: '',
        driverPhone: '',
        plateNo: '',
        notes: ''
      },
      dayTransportModes: {}
    },
    preTripTodos: [],
    itinerary: [],
    mapPins: [],
    accommodation: [],
    restaurants: [],
    shoppingPlaces: [],
    shoppingList: [],
    packingList: [
      { id: generateId('pack'), text: '全家人護照正本', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: generateId('pack'), text: '台灣汽車駕照正本＋日文譯本', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false }
    ],
    smartPackingDismissed: [],
    routePlanner: createEmptyRoutePlanner(ts),
    integrations: loadLocalIntegrations(),
    sakuraTracker: { id: 'sakura_main', updatedAt: ts, customNotes: [], aiForecast: null },
    preferences: createDefaultPreferences(ts)
  };
}

/**
 * 載入與儲存本機狀態（Offline-First）
 */
export function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const demo = createDemoState();
      saveLocalState(demo);
      return demo;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.tripInfo) {
      const demo = createDemoState();
      saveLocalState(demo);
      return demo;
    }
    // 若使用者先前仍在使用舊版 5 天 4 夜示範資料（schema < 6），自動升級為 2027-03-20 8 天 7 夜真實版，並完整保留金鑰與字體設定
    if (parsed.isDemo === true && (Number(parsed.schemaVersion) || 1) < SCHEMA_VERSION) {
      const upgraded = createDemoState();
      if (parsed.integrations && typeof parsed.integrations === 'object') {
        upgraded.integrations = {
          ...upgraded.integrations,
          ...parsed.integrations,
          geminiModel: normalizeGeminiModelName(parsed.integrations.geminiModel)
        };
      }
      if (parsed.preferences && typeof parsed.preferences === 'object') {
        upgraded.preferences = { ...upgraded.preferences, ...parsed.preferences };
      }
      saveLocalState(upgraded);
      return upgraded;
    }
    return normalizeState(parsed);
  } catch (err) {
    console.warn('讀取本機資料失敗，重新載入示範資料:', err);
    return createDemoState();
  }
}

export function saveLocalState(state) {
  try {
    state.updatedAt = nowIso();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (state.integrations && typeof state.integrations === 'object') {
      saveLocalIntegrations(state.integrations);
    }
  } catch (err) {
    console.error('儲存本機資料失敗:', err);
  }
}

export function normalizeState(raw) {
  const fallback = createEmptyState();
  const s = { ...fallback, ...raw };
  s.schemaVersion = SCHEMA_VERSION;
  s.tripInfo = {
    ...fallback.tripInfo,
    ...(raw.tripInfo || {}),
    flightSearch: { ...fallback.tripInfo.flightSearch, ...(raw.tripInfo?.flightSearch || {}) },
    flights: {
      ...fallback.tripInfo.flights,
      ...(raw.tripInfo?.flights || {}),
      outbound: { ...fallback.tripInfo.flights.outbound, ...(raw.tripInfo?.flights?.outbound || {}) },
      return: { ...fallback.tripInfo.flights.return, ...(raw.tripInfo?.flights?.return || {}) }
    },
    airportTransfer: {
      ...fallback.tripInfo.airportTransfer,
      ...(raw.tripInfo?.airportTransfer || {}),
      outbound: {
        ...fallback.tripInfo.airportTransfer.outbound,
        ...(raw.tripInfo?.airportTransfer?.outbound || {}),
        calendarEvents: { ...(raw.tripInfo?.airportTransfer?.outbound?.calendarEvents || {}) }
      },
      return: {
        ...fallback.tripInfo.airportTransfer.return,
        ...(raw.tripInfo?.airportTransfer?.return || {}),
        calendarEvents: { ...(raw.tripInfo?.airportTransfer?.return?.calendarEvents || {}) }
      }
    },
    carRental: {
      ...fallback.tripInfo.carRental,
      ...(raw.tripInfo?.carRental || {}),
      calendarEvents: { ...(raw.tripInfo?.carRental?.calendarEvents || {}) }
    },
    japanCharter: {
      ...fallback.tripInfo.japanCharter,
      ...(raw.tripInfo?.japanCharter || {})
    },
    dayTransportModes:
      raw.tripInfo?.dayTransportModes && typeof raw.tripInfo.dayTransportModes === 'object'
        ? { ...raw.tripInfo.dayTransportModes }
        : {}
  };
  for (const key of ['preTripTodos', 'itinerary', 'mapPins', 'accommodation', 'restaurants', 'shoppingPlaces', 'shoppingList', 'packingList']) {
    if (!Array.isArray(s[key])) s[key] = [];
  }
  s.accommodation = s.accommodation.map((h) => ({
    ...h,
    calendarEvents: h && typeof h.calendarEvents === 'object' ? { ...h.calendarEvents } : {}
  }));
  if (!Array.isArray(s.smartPackingDismissed)) s.smartPackingDismissed = [];
  if (typeof s.exchangeRate !== 'number' || Number.isNaN(s.exchangeRate)) s.exchangeRate = 0.215;

  // 整合設定（Google 日曆 Apps Script 與 Gemini AI）：嚴禁寫死金鑰，由本機與 Firestore 房間同步
  const localInt = loadLocalIntegrations();
  const rawInt = raw?.integrations && typeof raw.integrations === 'object' ? raw.integrations : null;
  const chosenInt = rawInt ? pickNewer(localInt, rawInt) : localInt;
  s.integrations = {
    ...createDefaultIntegrations(),
    ...(chosenInt || {}),
    calendarUrl: (chosenInt?.calendarUrl || '').trim(),
    calendarToken: (chosenInt?.calendarToken || '').trim(),
    geminiApiKey: (chosenInt?.geminiApiKey || '').trim(),
    geminiModel: normalizeGeminiModelName(chosenInt?.geminiModel),
    geminiEnableSearch: chosenInt?.geminiEnableSearch !== false,
    updatedAt: chosenInt?.updatedAt || '1970-01-01T00:00:00.000Z'
  };

  // 升級相容：若舊版資料沒有 routePlanner，自動補入示範預排分支；若有舊版 {A, B} 物件則無痛轉為動態 plans 陣列
  if (!s.routePlanner || typeof s.routePlanner !== 'object' || !Array.isArray(s.routePlanner.branches)) {
    s.routePlanner = s.isDemo ? createDemoRoutePlanner(s.updatedAt || nowIso()) : createEmptyRoutePlanner(s.updatedAt || nowIso());
  } else {
    s.routePlanner = {
      ...createEmptyRoutePlanner(s.updatedAt || nowIso()),
      ...s.routePlanner,
      branches: s.routePlanner.branches
        .map((b) => normalizeBranch(b, s.updatedAt || nowIso()))
        .filter(Boolean)
    };
  }
  // 櫻花追蹤資料（同步至 Firestore）
  if (!s.sakuraTracker || typeof s.sakuraTracker !== 'object') {
    s.sakuraTracker = s.isDemo
      ? createDefaultSakuraTracker(s.updatedAt || nowIso())
      : { id: 'sakura_main', updatedAt: s.updatedAt || nowIso(), customNotes: [], aiForecast: null };
  } else {
    s.sakuraTracker = {
      id: 'sakura_main',
      updatedAt: s.sakuraTracker.updatedAt || s.updatedAt || nowIso(),
      customNotes: Array.isArray(s.sakuraTracker.customNotes) ? s.sakuraTracker.customNotes : [],
      aiForecast: s.sakuraTracker.aiForecast || null
    };
  }

  // 外觀偏好（字體風格，同步至 Firestore）
  const defPrefs = createDefaultPreferences(s.updatedAt || nowIso());
  const rawFont = s.preferences?.fontTheme;
  s.preferences = {
    id: 'prefs_main',
    fontTheme: FONT_THEMES.some((f) => f.key === rawFont) ? rawFont : defPrefs.fontTheme,
    updatedAt: s.preferences?.updatedAt || defPrefs.updatedAt
  };

  return s;
}

/**
 * Last-Write-Wins (LWW) 雙端合併演算法
 * 比較每筆紀錄的 updatedAt ISO 時間戳，較新者勝出（支援軟刪除 deleted: true）
 */
function pickNewer(localObj, remoteObj) {
  if (!localObj) return remoteObj;
  if (!remoteObj) return localObj;
  const lt = Date.parse(localObj.updatedAt || '1970-01-01T00:00:00Z') || 0;
  const rt = Date.parse(remoteObj.updatedAt || '1970-01-01T00:00:00Z') || 0;
  return rt > lt ? remoteObj : localObj;
}

function mergeArrayLWW(localArr = [], remoteArr = []) {
  const map = new Map();
  for (const item of localArr) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of remoteArr) {
    if (!item || !item.id) continue;
    if (!map.has(item.id)) {
      map.set(item.id, item);
    } else {
      map.set(item.id, pickNewer(map.get(item.id), item));
    }
  }
  return Array.from(map.values());
}

export function mergeStatesLWW(localState, remoteState) {
  const local = normalizeState(localState);
  const remote = normalizeState(remoteState);

  const newerTop = pickNewer(local, remote);
  const newerTrip = pickNewer(local.tripInfo, remote.tripInfo);

  const mergedTripInfo = {
    ...newerTrip,
    flightSearch: pickNewer(local.tripInfo.flightSearch, remote.tripInfo.flightSearch),
    flights: pickNewer(local.tripInfo.flights, remote.tripInfo.flights),
    airportTransfer: pickNewer(local.tripInfo.airportTransfer, remote.tripInfo.airportTransfer),
    carRental: pickNewer(local.tripInfo.carRental, remote.tripInfo.carRental),
    japanCharter: pickNewer(local.tripInfo.japanCharter, remote.tripInfo.japanCharter)
  };

  const dismissedSet = new Set([
    ...(local.smartPackingDismissed || []),
    ...(remote.smartPackingDismissed || [])
  ]);

  const newerPlanner = pickNewer(local.routePlanner, remote.routePlanner);
  const mergedRoutePlanner = {
    ...newerPlanner,
    branches: mergeArrayLWW(local.routePlanner?.branches || [], remote.routePlanner?.branches || [])
  };

  const mergedIntegrations = pickNewer(local.integrations, remote.integrations);

  const newerSakura = pickNewer(local.sakuraTracker, remote.sakuraTracker);
  const mergedSakuraTracker = {
    ...newerSakura,
    customNotes: mergeArrayLWW(local.sakuraTracker?.customNotes || [], remote.sakuraTracker?.customNotes || []),
    aiForecast: pickNewer(local.sakuraTracker?.aiForecast, remote.sakuraTracker?.aiForecast)
  };

  const mergedPreferences = pickNewer(local.preferences, remote.preferences);

  return normalizeState({
    schemaVersion: SCHEMA_VERSION,
    isDemo: newerTop.isDemo,
    updatedAt: newerTop.updatedAt || nowIso(),
    exchangeRate: newerTop.exchangeRate ?? local.exchangeRate,
    tripInfo: mergedTripInfo,
    preTripTodos: mergeArrayLWW(local.preTripTodos, remote.preTripTodos),
    itinerary: mergeArrayLWW(local.itinerary, remote.itinerary),
    mapPins: mergeArrayLWW(local.mapPins, remote.mapPins),
    accommodation: mergeArrayLWW(local.accommodation, remote.accommodation),
    restaurants: mergeArrayLWW(local.restaurants, remote.restaurants),
    shoppingPlaces: mergeArrayLWW(local.shoppingPlaces, remote.shoppingPlaces),
    shoppingList: mergeArrayLWW(local.shoppingList, remote.shoppingList),
    packingList: mergeArrayLWW(local.packingList, remote.packingList),
    smartPackingDismissed: Array.from(dismissedSet),
    routePlanner: mergedRoutePlanner,
    integrations: mergedIntegrations,
    sakuraTracker: mergedSakuraTracker,
    preferences: mergedPreferences
  });
}

/**
 * ✨ 智慧行李建議引擎（與飯店設施 & 富士山天氣即時連動）
 */
export function computeSmartPackingSuggestions(state, weatherSummary) {
  const activeHotels = (state.accommodation || []).filter((h) => !h.deleted);
  const activePacking = (state.packingList || []).filter((p) => !p.deleted);
  const dismissed = new Set(state.smartPackingDismissed || []);
  const existingTexts = activePacking.map((p) => p.text.toLowerCase());

  const suggestions = [];

  const addSug = (id, triggerLabel, triggerType, items) => {
    if (dismissed.has(id)) return;
    // 過濾掉已在行李清單中的相似項目
    const remainingItems = items.filter(
      (it) => !existingTexts.some((t) => t.includes(it.matchKey.toLowerCase()))
    );
    if (remainingItems.length === 0) return;
    suggestions.push({ id, triggerLabel, triggerType, items: remainingItems });
  };

  // 1. 飯店設施連動
  const hasPool = activeHotels.some((h) => h.facilities?.pool);
  const hasOnsen = activeHotels.some((h) => h.facilities?.onsen);
  const hasLaundry = activeHotels.some((h) => h.facilities?.laundry);
  const lacksSterilizer = activeHotels.length > 0 && activeHotels.some((h) => !h.facilities?.sterilizer);
  const lacksKettle = activeHotels.length > 0 && activeHotels.some((h) => !h.facilities?.kettleMicrowave);
  const lacksBedSafety = activeHotels.length > 0 && activeHotels.some((h) => !h.facilities?.babyCrib && !h.facilities?.bedGuard);

  if (hasPool) {
    addSug('smart_pool', '🏨 偵測到飯店附設「泳池」', 'hotel', [
      { text: '大人與小孩泳衣、泳帽', category: 'shared', matchKey: '泳衣' },
      { text: '寶寶防水游泳尿布（3–4 片）', category: 'baby', matchKey: '防水' },
      { text: '泳圈／臂圈與蛙鏡', category: 'baby', matchKey: '泳圈' }
    ]);
  }

  if (hasLaundry) {
    addSug('smart_laundry', '🧺 偵測到飯店有「投幣洗烘衣機」', 'hotel', [
      { text: '旅行用洗衣球 4–5 顆（可少帶一半換洗衣物！）', category: 'shared', matchKey: '洗衣球' },
      { text: '輕便摺疊衣架／夾鏈袋（收髒衣用）', category: 'shared', matchKey: '衣架' }
    ]);
  }

  if (hasOnsen) {
    addSug('smart_onsen', '♨️ 偵測到飯店有「溫泉／貸切風呂」', 'hotel', [
      { text: '寶寶高保濕乳液（泡湯後防乾癢）', category: 'baby', matchKey: '保濕乳液' },
      { text: '防水小提袋（進出大浴場裝換洗衣物）', category: 'shared', matchKey: '小提袋' }
    ]);
  }

  if (lacksSterilizer) {
    addSug('smart_no_sterilizer', '🍼 偵測到飯店「無提供奶瓶消毒鍋」', 'hotel', [
      { text: '拋棄式奶瓶／免洗內袋 或 奶瓶消毒錠＋摺疊水盆', category: 'baby', matchKey: '消毒' },
      { text: '旅行分裝奶瓶清潔液＆小奶瓶刷', category: 'baby', matchKey: '奶瓶刷' }
    ]);
  }

  if (lacksKettle) {
    addSug('smart_no_kettle', '♨️ 偵測到飯店「無房內快煮壺／微波爐」', 'hotel', [
      { text: '大容量 70°C 保溫瓶（沿途育嬰室先裝熱水）', category: 'baby', matchKey: '大容量' },
      { text: 'USB 攜帶式溫奶器', category: 'baby', matchKey: '溫奶器' }
    ]);
  }

  if (lacksBedSafety) {
    addSug('smart_no_crib', '🛏️ 有飯店未勾選「嬰兒床／床圍」', 'hotel', [
      { text: '便攜充氣床圍或確認併床防摔備案', category: 'baby', matchKey: '床圍' }
    ]);
  }

  // 2. 天氣連動（即時 Open-Meteo 預報或出發季節）
  const minTemp = weatherSummary?.minTemp;
  const maxRain = weatherSummary?.maxRain ?? weatherSummary?.maxRainProb;
  const maxWind = weatherSummary?.maxWind;

  if (typeof minTemp === 'number' && minTemp <= 12) {
    addSug('smart_cold', `🌡️ 富士山預報低溫下探 ${Math.round(minTemp)}°C`, 'weather', [
      { text: '防風保暖外套（洋蔥式穿搭外層）', category: 'shared', matchKey: '防風保暖外套' },
      { text: '發熱衣、毛帽、脖圍與暖暖包', category: 'baby', matchKey: '暖暖包' },
      { text: '嬰兒推車防風保暖腳套／毛毯', category: 'baby', matchKey: '腳套' }
    ]);
  } else if (typeof minTemp === 'number' && minTemp <= 18) {
    addSug('smart_cool', `🍃 富士山早晚微涼（低溫約 ${Math.round(minTemp)}°C）`, 'weather', [
      { text: '大人小孩防風薄外套（湖畔早晚溫差大）', category: 'shared', matchKey: '薄外套' }
    ]);
  }

  if (typeof maxRain === 'number' && maxRain >= 35) {
    addSug('smart_rain', `☔ 預報降雨機率達 ${Math.round(maxRain)}%`, 'weather', [
      { text: '嬰兒推車專用雨罩', category: 'baby', matchKey: '推車專用雨罩' },
      { text: '輕便折疊傘＆小孩防水鞋／小雨衣', category: 'shared', matchKey: '折疊傘' }
    ]);
  }

  if (typeof maxWind === 'number' && maxWind >= 22) {
    addSug('smart_wind', `💨 湖畔陣風偏強（約 ${Math.round(maxWind)} km/h）`, 'weather', [
      { text: '防風連帽外套＆寶寶防風小帽', category: 'baby', matchKey: '防風小帽' }
    ]);
  }

  // 若尚無即時低溫/降雨但出發日在冬季/早春月份，給予季節提醒推薦
  if (!weatherSummary && state.tripInfo?.startDate) {
    const month = new Date(state.tripInfo.startDate).getMonth() + 1;
    if (month <= 4 || month >= 11) {
      addSug('smart_season_winter', `❄️ 出發月份（${month} 月）富士山早晚偏冷`, 'weather', [
        { text: '防風保暖外套＆暖暖包', category: 'shared', matchKey: '防風保暖外套' },
        { text: '推車雨罩（兼擋冷風超好用）', category: 'baby', matchKey: '推車雨罩' }
      ]);
    }
  }

  return suggestions;
}
