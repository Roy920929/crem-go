/**
 * CREM Go! — Unified Shared JSON Schema & Demo Data
 * Schema Version: 1
 * Supports Offline-First localStorage + Last-Write-Wins (LWW) Cloud Sync
 */

export const SCHEMA_VERSION = 5;
export const STORAGE_KEY = 'cremgo_fuji_state_v1';
export const INTEGRATIONS_STORAGE_KEY = 'cremgo_integrations_v1';
export const FONT_PREF_KEY = 'cremgo_font_theme_v1';
export const ITIN_VIEW_KEY = 'cremgo_itin_view_mode_v1';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const GEMINI_FALLBACK_MODELS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];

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
    name: '日本氣象株式會社（櫻花導航）',
    url: 'https://n-kishou.com/corp/news-contents/sakura/',
    tag: '最早發布',
    desc: '最早發布全日本櫻花開花與滿開預測，精準度高，適合提早規劃四月賞櫻日程。'
  },
  {
    id: 'sakura_weathernews',
    name: 'Weathernews 櫻花頻道',
    url: 'https://weathernews.jp/sakura/',
    tag: '即時照片',
    desc: '花況更新快，匯集各地網友即時上傳的花況照片回報。'
  },
  {
    id: 'sakura_tenki',
    name: '日本氣象協會 tenki.jp',
    url: 'https://tenki.jp/sakura/',
    tag: '天氣連動',
    desc: '結合每日氣溫、降雨預報與賞櫻指數，適合出發前微調賞櫻天數。'
  },
  {
    id: 'sakura_weathermap',
    name: 'Weathermap 櫻花前線',
    url: 'https://sakura.weathermap.jp/',
    tag: '視覺前線圖',
    desc: '視覺化全國開花前線圖，一眼看懂東京與河口湖的花期差距。'
  },
  {
    id: 'sakura_walkerplus',
    name: 'Walkerplus 賞櫻名所',
    url: 'https://hanami.walkerplus.com/',
    tag: '單點花況',
    desc: '可精準查詢河口湖北岸、新倉山淺間公園等單一景點的即時花況與夜櫻情報。'
  },
  {
    id: 'sakura_fujisan',
    name: '富士河口湖觀光聯盟',
    url: 'https://fujisan.ne.jp/',
    tag: '在地公告',
    desc: '富士山與河口湖在地櫻花祭典、交通管制、臨時停車與最新花況公告。'
  }
];

export function createDefaultSakuraTracker(ts = nowIso()) {
  return {
    id: 'sakura_main',
    updatedAt: ts,
    customNotes: [
      {
        id: 'sakura_note_demo_1',
        title: '新倉山淺間公園（忠靈塔＋富士山＋櫻花）',
        url: 'https://hanami.walkerplus.com/',
        note: '四月上旬～中旬最美；帶推車可走緩坡道，建議 08:30 前抵達避開停車與拍照排隊。',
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
 * 產生完整的「日本富士山 5 天 4 夜親子自駕」示範資料
 */
export function createDemoState() {
  const ts = nowIso();
  const startDate = addDaysStr(14); // 14 天後出發（可觸發季節氣候提示 & 預約倒數提醒）
  const endDate = addDaysStr(18);
  const transferDeadline = addDaysStr(5); // 5 天後截止（觸發頂部行前警示橫幅！）
  const freeCancelDate = addDaysStr(7); // 7 天後免費取消截止

  return {
    schemaVersion: SCHEMA_VERSION,
    isDemo: true,
    updatedAt: ts,
    exchangeRate: 0.215, // 1 JPY -> TWD
    tripInfo: {
      id: 'trip_main',
      title: '日本富士山 5 天 4 夜親子自駕',
      startDate,
      endDate,
      adults: 2,
      children: 1,
      childAgesNote: '1 歲半寶寶（需汽座＋推車）',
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
          flightNo: 'JL096',
          airline: '日本航空 JAL',
          date: startDate,
          departAirport: 'TSA 台北松山',
          arriveAirport: 'HND 東京羽田',
          departTime: '09:10',
          arriveTime: '13:10',
          terminal: '松山第一航廈 → 羽田 T3',
          checkinNote: '起飛前 2.5 小時開櫃（06:40）；松山出境後右側有育嬰室與飲水機',
          baggageAllowance: '託運 23kg × 2 件/人・手提 10kg',
          strollerNote: '申請機邊託運（Gate Check），折疊收納袋先裝好掛名牌'
        },
        return: {
          flightNo: 'JL099',
          airline: '日本航空 JAL',
          date: endDate,
          departAirport: 'HND 東京羽田',
          arriveAirport: 'TSA 台北松山',
          departTime: '17:55',
          arriveTime: '20:55',
          terminal: '羽田 T3 → 松山第一航廈',
          checkinNote: '建議 15:00 還車抵達 T3；4F 江戶小路與登機口旁皆有寬敞育嬰室',
          baggageAllowance: '託運 23kg × 2 件/人・手提 10kg',
          strollerNote: '羽田機場過安檢後提供免費機場推車可借至登機口'
        }
      },
      airportTransfer: {
        updatedAt: ts,
        outbound: {
          booked: false, // 故意預設未預約，示範頂部醒目提醒！
          channel: '信用卡免費機場接送（預約專線／網銀）',
          deadlineDate: transferDeadline,
          pickupTime: '06:00',
          pickupLocation: '台灣住家大樓大廳',
          carSeatConfirmed: true,
          carSeatNote: '需 1 張幼兒安全汽座（1–4 歲）',
          luggageCount: '29吋 × 2 + 登機箱 × 1 + 折疊推車 × 1',
          driverName: '',
          driverPhone: '',
          plateNo: ''
        },
        return: {
          booked: false,
          channel: '信用卡免費機場接送 / 自費包車備案',
          deadlineDate: transferDeadline,
          pickupTime: '21:30',
          pickupLocation: '台北松山機場國際線入境大廳',
          carSeatConfirmed: true,
          carSeatNote: '需 1 張幼兒安全汽座（1–4 歲）',
          luggageCount: '29吋 × 2 + 戰利品軟袋 × 1 + 推車 × 1',
          driverName: '',
          driverPhone: '',
          plateNo: ''
        }
      },
      carRental: {
        updatedAt: ts,
        company: 'Toyota Rent a Car（羽田機場店）',
        carModel: 'Noah / Voxy 7人座休旅（好放推車＋大行李）',
        pickupBranch: '羽田機場店（T3 一樓租車櫃檯搭免費接駁車 10 分）',
        pickupTime: `${startDate} 14:15`,
        returnBranch: '羽田機場店（還車前 3km 加滿油）',
        returnTime: `${endDate} 14:45`,
        freeCancelDate: addDaysStr(10),
        fuelType: 'Regular 無鉛汽油（紅色油槍 ⛽）',
        etcNote: '已加租 ETC 卡（中央道／東名高速走紫色 ETC 專用道，回程門市一併結算）',
        childSeatConfirmed: true,
        childSeatDetail: '已預約幼兒安全汽座 × 1（請取車時現場試裝確認 ISOFIX 穩固）',
        emergencyPhone: '0120-010-789（24H 中文道路救援）',
        bookingRef: 'TRC-2026-88419',
        calendarEvents: {}
      }
    },

    itinerary: [
      // Day 1
      {
        id: 'itin_d1_1',
        day: 1,
        time: '14:15',
        title: '羽田機場取車＆裝妥兒童汽座',
        category: '自駕交通',
        address: '東京都大田区羽田空港 租車中心',
        mapCode: '3 116 584*55',
        lat: 35.5446,
        lng: 139.7671,
        parking: '租車門市附設交車區',
        notes: '檢查外觀拍照、確認 ETC 卡已插入、導航切中文語音、先輸入第一站 MapCode。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d1_2',
        day: 1,
        time: '15:30',
        title: '海老名休息站（海老名 SA 下行）補眠＆餵奶',
        category: '休息補給',
        address: '神奈川県海老名市大谷南5-2-1',
        mapCode: '15 081 612*14',
        lat: 35.4307,
        lng: 139.4024,
        parking: '免費大型停車場（有無障礙與親子優先車位）',
        notes: '東名高速超人氣休息站！必買波蘿麵包；育嬰室有 70°C 調乳熱水機與獨立哺乳間。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d1_3',
        day: 1,
        time: '17:20',
        title: '西松屋 富士吉田店（補尿布、寶寶粥與防風備品）',
        category: '母嬰採買',
        address: '山梨県富士吉田市上吉田東2-1-25',
        mapCode: '161 217 485*77',
        lat: 35.4793,
        lng: 138.8076,
        parking: '店前免費平面大停車場（超好停）',
        notes: '第一晚先來把整趟的尿布、濕紙巾、寶寶餅乾與副食品一次買齊，免從台灣扛！',
        tags: { nursingRoom: true, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d1_4',
        day: 1,
        time: '18:30',
        title: '入住「富士山奶油森之湯溫泉親子飯店」',
        category: '住宿休息',
        address: '山梨県南都留郡富士河口湖町浅川1165-1',
        mapCode: '161 302 254*12',
        lat: 35.5122,
        lng: 138.7745,
        parking: '飯店免費平面停車場（就在大廳旁）',
        notes: '辦理入住確認嬰兒床與澡盆已放進房間，享用飯店自助晚餐後泡私人貸切風呂。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // Day 2
      {
        id: 'itin_d2_1',
        day: 2,
        time: '09:00',
        title: '河口湖大石公園（富士山湖景散步＆霜淇淋）',
        category: '親子景點',
        address: '山梨県南都留郡富士河口湖町大石2585',
        mapCode: '161 360 444*25',
        lat: 35.5227,
        lng: 138.7455,
        parking: '免費大型平面停車場（早點到免排隊）',
        notes: '上午順光拍富士山最清楚！步道全平緩推車超順，自然生活館有乾淨廁所與尿布台。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d2_2',
        day: 2,
        time: '11:30',
        title: 'ほうとう不動 東戀路店（超人氣餺飥麵）',
        category: '親子美食',
        address: '山梨県南都留郡富士河口湖町船津東恋路2458',
        mapCode: '161 241 667*63',
        lat: 35.4906,
        lng: 138.7586,
        parking: '店旁超大免費停車場',
        notes: '白色雲朵造型建築超吸睛！11:30 前到免排隊；南瓜蔬菜湯頭清甜超適合分給寶寶吃。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d2_3',
        day: 2,
        time: '14:00',
        title: '富士急樂園・湯瑪士樂園（Thomas Land）',
        category: '親子景點',
        address: '山梨県富士吉田市新西原5-6-1',
        mapCode: '161 215 113*28',
        lat: 35.4871,
        lng: 138.7805,
        parking: '第一停車場（收費，離湯瑪士園區入口近）',
        notes: '免費入園可單買湯瑪士設施券！園內育嬰室有獨立哺乳間、70°C 調乳熱水與微波爐。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d2_4',
        day: 2,
        time: '17:00',
        title: '回飯店室內溫水泳池戲水＆溫泉放鬆',
        category: '住宿休息',
        address: '山梨県南都留郡富士河口湖町浅川1165-1',
        mapCode: '161 302 254*12',
        lat: 35.5122,
        lng: 138.7745,
        parking: '飯店免費停車場',
        notes: '記得幫寶寶穿上防水游泳尿布，游完泳直接在飯店洗烘衣機洗好泳衣超方便。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // Day 3
      {
        id: 'itin_d3_1',
        day: 3,
        time: '09:30',
        title: '富士野生動物園 Fuji Safari Park',
        category: '親子景點',
        address: '静岡県裾野市須山字藤原2255-27',
        mapCode: '50 383 688*41',
        lat: 35.2588,
        lng: 138.8075,
        parking: '園區免費停車場，也可直接開租來的車進猛獸區！',
        notes: '自駕直接開進動物區寶寶完全不怕風吹日曬！另外可去互動牧場餵小馬與水豚。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d3_2',
        day: 3,
        time: '13:30',
        title: '時之栖／御殿場高原 親子景觀午餐',
        category: '親子美食',
        address: '静岡県御殿場市神山719',
        mapCode: '50 245 771*82',
        lat: 35.2494,
        lng: 138.9183,
        parking: '大片免費平面停車場',
        notes: '腹地寬廣好跑跳，餐廳提供兒童椅、兒童餐與乾淨育嬰室。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d3_3',
        day: 3,
        time: '15:30',
        title: '入住御殿場溫泉渡假飯店（富士景觀房）',
        category: '住宿休息',
        address: '静岡県御殿場市深沢1312',
        mapCode: '50 403 335*44',
        lat: 35.3075,
        lng: 138.9612,
        parking: '飯店免費停車場（離 Outlet 只要 3 分鐘）',
        notes: '位置超近御殿場 Outlet，隔天一早退房直接開門衝戰利品！',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // Day 4
      {
        id: 'itin_d4_1',
        day: 4,
        time: '10:00',
        title: '御殿場 Premium Outlets（夫妻輪流逛＋兒童遊戲區）',
        category: '逛街採買',
        address: '静岡県御殿場市深沢1312',
        mapCode: '50 403 275*17',
        lat: 35.3073,
        lng: 138.9628,
        parking: '場內超大免費停車場（建議停 P4 或 Hill Side 離美食街近）',
        notes: 'Hill Side 區有超新育嬰室、70°C 調乳機、兒童小樂園與富士山景！服務台可免費借推車。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d4_2',
        day: 4,
        time: '12:30',
        title: 'ITADAKI TERRACE 美食廣場（看富士山吃飯）',
        category: '親子美食',
        address: '御殿場 Premium Outlets Hill Side 區域',
        mapCode: '50 403 275*17',
        lat: 35.3082,
        lng: 138.9648,
        parking: 'Outlet 免費停車場',
        notes: '設有專屬親子矮桌區、大量兒童餐椅、洗手台與旁邊就是育嬰室，避開 12:00 尖峰最舒服。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d4_3',
        day: 4,
        time: '16:00',
        title: '山中湖白鳥濱（餵天鵝＆看夕陽富士山）',
        category: '親子景點',
        address: '山梨県南都留郡山中湖村平野',
        mapCode: '161 131 446*33',
        lat: 35.4243,
        lng: 138.8986,
        parking: '湖畔免費停車空地',
        notes: '小朋友超愛看大白鳥！湖邊風大，下車前記得幫寶寶套上防風外套與帽子。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: false, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },

      // Day 5
      {
        id: 'itin_d5_1',
        day: 5,
        time: '09:30',
        title: '忍野八海輕鬆散步＆買富士山伴手禮',
        category: '親子景點',
        address: '山梨県南都留郡忍野村忍草',
        mapCode: '161 163 724*58',
        lat: 35.4601,
        lng: 138.8329,
        parking: '周邊收費停車場（約 ¥300/次）',
        notes: '早上人潮較少、泉水清澈見底可以看到大鯉魚；小橋略窄推車慢行即可。',
        tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: false },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d5_2',
        day: 5,
        time: '12:00',
        title: '足柄休息站（EXPASA 足柄 上行）午餐＆最後補貨',
        category: '休息補給',
        address: '静岡県駿東郡小山町桑木603-18',
        mapCode: '50 498 511*22',
        lat: 35.3257,
        lng: 138.9834,
        parking: '高速休息站免費大停車場',
        notes: '返程往羽田必停！設備新穎，有獨立哺乳室、70°C 熱水與小小孩放風區。',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'itin_d5_3',
        day: 5,
        time: '14:45',
        title: '加滿 Regular 油還車 → 羽田 T3 報到搭機',
        category: '自駕交通',
        address: '羽田機場租車還車點 → 第三航廈',
        mapCode: '3 116 584*55',
        lat: 35.5446,
        lng: 139.7671,
        parking: '還車門市免費接駁車直達 T3 出境層',
        notes: '保留最後一次加油收據給門市確認；T3 4F 有哺乳室與尿布台，起飛前先換好尿布！',
        tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true },
        visited: false,
        updatedAt: ts,
        deleted: false
      }
    ],

    mapPins: [
      {
        id: 'pin_oishi',
        name: '河口湖大石公園（自然生活館）',
        category: 'attraction',
        lat: 35.5227,
        lng: 138.7455,
        mapCode: '161 360 444*25',
        address: '山梨県南都留郡富士河口湖町大石2585',
        notes: '步道全平緩超適合推車！上午拍富士山最美，必吃藍莓與巨峰葡萄霜淇淋。',
        sos: {
          hasNursingRoom: false,
          hasHotWater70: false,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: '自然生活館旁多功能無障礙廁所（1F 平面）',
          testedNote: '多功能廁所空間大、爸爸可推嬰兒車直接進去換尿布。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_safari',
        name: '富士野生動物園 Fuji Safari Park',
        category: 'attraction',
        lat: 35.2588,
        lng: 138.8075,
        mapCode: '50 383 688*41',
        address: '静岡県裾野市須山字藤原2255-27',
        notes: '可直接開自家租車進猛獸與草食動物區，下雨也不怕！互動區小朋友超嗨。',
        sos: {
          hasNursingRoom: true,
          hasHotWater70: true,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: '互動牧場旁「Baby Room」獨立小屋（1F）',
          testedNote: '內有 70°C 調乳熱水器、3 個尿布台（爸爸可進公共區）、獨立拉簾哺乳間。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_gotemba',
        name: '御殿場 Premium Outlets（Hill Side 育嬰室）',
        category: 'outlet',
        lat: 35.3073,
        lng: 138.9628,
        mapCode: '50 403 275*17',
        address: '静岡県御殿場市深沢1312',
        notes: '關東最大富士山景 Outlet！West / East / Hill Side 三區都有育嬰室，Hill Side 最新最寬敞。',
        sos: {
          hasNursingRoom: true,
          hasHotWater70: true,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: 'Hill Side 美食廣場旁 1F 育嬰室、West Zone Welcome Center 旁',
          testedNote: '五星級育嬰室！有 70°C 調乳機、微波爐、自動尿布垃圾桶；爸爸可進換尿布與調奶區。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_thomas',
        name: '富士急・湯瑪士樂園 Thomas Land',
        category: 'attraction',
        lat: 35.4871,
        lng: 138.7805,
        mapCode: '161 215 113*28',
        address: '山梨県富士吉田市新西原5-6-1',
        notes: '1–5 歲小小孩天堂！免買大門票即可入園，單買湯瑪士設施票最划算。',
        sos: {
          hasNursingRoom: true,
          hasHotWater70: true,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: '湯瑪士餐廳旁 1F 專屬「Baby Center」',
          testedNote: '提供 70°C 調乳熱水、微波爐可加熱副食品，爸爸可陪同進入換尿布區。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_nishimatsuya',
        name: '西松屋 富士吉田店',
        category: 'baby_store',
        lat: 35.4793,
        lng: 138.8076,
        mapCode: '161 217 485*77',
        address: '山梨県富士吉田市上吉田東2-1-25',
        notes: '河口湖周邊最大母嬰採買站！尿布、副食品、寶寶防風外套、雨罩、玩具超平價。',
        sos: {
          hasNursingRoom: true,
          hasHotWater70: false,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: '賣場深處洗手間旁（1F）',
          testedNote: '走道寬敞好推車，有換尿布台與哺乳室，但無熱水機建議自備保溫瓶。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_akachan_numazu',
        name: '阿卡將本舖（LaLaport 沼津店）',
        category: 'baby_store',
        lat: 35.1157,
        lng: 138.8394,
        mapCode: '50 021 384*12',
        address: '静岡県沼津市東椎路字東荒301-3（3F）',
        notes: '若往南繞沼津／三島必逛！品項比西松屋更齊全，退稅方便、商場親子設施頂級。',
        sos: {
          hasNursingRoom: true,
          hasHotWater70: true,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: 'LaLaport 3F 阿卡將店內 & 各樓層 Baby Room',
          testedNote: '超高規格育嬰室，70°C 調乳機、身高體重計、微波爐與寬敞尿布台，爸爸可進入。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_hotel_kawaguchiko',
        name: '富士山奶油森之湯溫泉親子飯店',
        category: 'hotel',
        lat: 35.5122,
        lng: 138.7745,
        mapCode: '161 302 254*12',
        address: '山梨県南都留郡富士河口湖町浅川1165-1',
        notes: '附設室內溫水泳池、貸切溫泉、投幣洗烘衣機，推開窗就是逆富士湖景！',
        sos: {
          hasNursingRoom: true,
          hasHotWater70: true,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: '1F 大廳右側哺乳室 & 餐廳旁無障礙廁所',
          testedNote: '大廳備有 70°C 調乳熱水，餐廳免費提供寶寶粥與圍兜。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_houtou',
        name: 'ほうとう不動 東戀路店（雲朵餺飥麵）',
        category: 'restaurant',
        lat: 35.4906,
        lng: 138.7586,
        mapCode: '161 241 667*63',
        address: '山梨県南都留郡富士河口湖町船津東恋路2458',
        notes: '名建築師保坂猛操刀的純白雲朵屋！室內挑高不怕寶寶吵，推車可直接推到桌邊。',
        sos: {
          hasNursingRoom: false,
          hasHotWater70: false,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: '入口側邊乾淨洗手間（1F）',
          testedNote: '無障礙廁所內建尿布台，爸爸也能放心帶寶寶換。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_ashigara_sa',
        name: 'EXPASA 足柄休息站（上行・超強補給點）',
        category: 'nearby',
        lat: 35.3257,
        lng: 138.9834,
        mapCode: '50 498 511*22',
        address: '静岡県駿東郡小山町桑木603-18',
        notes: '東名高速親子最強中繼站，回東京途中有足湯、美食街與頂級育嬰室。',
        sos: {
          hasNursingRoom: true,
          hasHotWater70: true,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: '主建築 1F 資訊台旁「Baby Corner」',
          testedNote: '24H 開放 70°C 調乳熱水機與寬敞尿布台，爸爸可進入調奶換尿布。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_ogino',
        name: 'OGINO 河口湖大型超市（生鮮＋藥妝）',
        category: 'nearby',
        lat: 35.4956,
        lng: 138.7574,
        mapCode: '161 242 295*08',
        address: '山梨県南都留郡富士河口湖町船津545-3',
        notes: '買麝香葡萄、草莓、鮮奶與熟食超便宜！旁邊還有百元店與藥妝，停車免費。',
        sos: {
          hasNursingRoom: false,
          hasHotWater70: false,
          hasDiaperTable: true,
          dadCanEnter: true,
          hasCleanToilet: true,
          floorNote: '賣場入口右側洗手間（1F）',
          testedNote: '商場內多功能廁所有尿布台，買完草莓順便換尿布很順路。'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'pin_wish_swan',
        name: '山中湖白鳥濱（餵天鵝秘境）',
        category: 'wishlist',
        lat: 35.4243,
        lng: 138.8986,
        mapCode: '161 131 446*33',
        address: '山梨県南都留郡山中湖村平野',
        notes: '想帶寶寶近距離看白色天鵝與超大富士山合照！湖邊販賣機有賣飼料。',
        sos: {
          hasNursingRoom: false,
          hasHotWater70: false,
          hasDiaperTable: false,
          dadCanEnter: false,
          hasCleanToilet: true,
          floorNote: '停車場旁公共洗手間',
          testedNote: '戶外湖畔較簡便，建議換尿布改到車上或開車 5 分鐘至森之驛。'
        },
        updatedAt: ts,
        deleted: false
      }
    ],

    accommodation: [
      {
        id: 'hotel_1',
        name: '富士山奶油森之湯溫泉親子飯店',
        jpName: '富士山クリーム森の湯リゾート 河口湖',
        nights: 'Day 1 – Day 3（2 晚）',
        bookingRef: 'AGD-88392041',
        checkIn: `${startDate} 15:00`,
        checkOut: `${addDaysStr(16)} 11:00`,
        freeCancelDate,
        address: '山梨県南都留郡富士河口湖町浅川1165-1',
        phone: '0555-72-0011',
        mapCode: '161 302 254*12',
        wifiSsid: 'FujiCream_Guest_5G',
        wifiPass: 'fuji3776stay',
        facilities: {
          pool: true,          // 勾選有泳池 → 自動觸發智慧建議（泳衣、防水尿布、泳圈等）
          onsen: true,         // 勾選有溫泉 → 建議溫泉小提袋與乳液
          laundry: true,       // 勾選有洗烘衣機 → 建議洗衣球、減少換洗衣物
          babyCrib: true,
          bedGuard: true,
          babyTub: true,
          sterilizer: false,   // 未提供消毒鍋 → 自動建議拋棄式奶瓶／消毒錠
          kettleMicrowave: true
        },
        nearby5min: {
          convenience: 'Lawson 河口湖淺川店（開車 2 分鐘，24H 營業）',
          supermarket: 'OGINO 河口湖超市＆Welcia 藥妝（開車 5 分鐘）',
          parking: '飯店門口免費平面停車格（免移車好搬推車）',
          pediatric: '富士吉田市立醫院 夜間急診（開車 12 分鐘・0555-22-4111）'
        },
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'hotel_2',
        name: '御殿場富士景觀溫泉渡假飯店',
        jpName: 'ホテルクラッド 御殿場（HOTEL CLAD）',
        nights: 'Day 3 – Day 5（2 晚）',
        bookingRef: 'BKG-55219408',
        checkIn: `${addDaysStr(16)} 15:00`,
        checkOut: `${endDate} 10:00`,
        freeCancelDate: addDaysStr(11),
        address: '静岡県御殿場市深沢2839-1',
        phone: '0550-81-0321',
        mapCode: '50 403 335*44',
        wifiSsid: 'CLAD_FujiView',
        wifiPass: 'gotemba2026',
        facilities: {
          pool: false,
          onsen: true,
          laundry: true,
          babyCrib: true,
          bedGuard: false,
          babyTub: false,
          sterilizer: false,
          kettleMicrowave: true
        },
        nearby5min: {
          convenience: '7-Eleven 御殿場深澤店（開車 3 分鐘，24H）',
          supermarket: '御殿場 Premium Outlets & MaxValu 超市（步行 3 分 / 開車 6 分）',
          parking: '住客免費平面停車場（連通木之花之湯溫泉）',
          pediatric: '御殿場救急醫療中心（夜間小兒對應・開車 10 分・0550-83-1111）'
        },
        updatedAt: ts,
        deleted: false
      }
    ],

    restaurants: [
      {
        id: 'rest_1',
        name: 'ほうとう不動 東戀路店',
        area: '河口湖',
        tags: ['兒童餐椅', '附設停車場', '推車可入內', '免久候'],
        mustOrder: '不動招牌蔬菜餺飥麵（南瓜湯底清甜）、手作豆皮壽司',
        queueTip: '11:00 開門即到或 14:00 後離峰幾乎免排隊；店內位子超過 200 席翻桌快。',
        mapCode: '161 241 667*63',
        address: '山梨県南都留郡富士河口湖町船津東恋路2458',
        favorite: true,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'rest_2',
        name: '甲州ほうとう小作 河口湖店',
        area: '河口湖',
        tags: ['兒童餐椅', '榻榻米／包廂', '附設停車場', '有兒童餐'],
        mustOrder: '南瓜餺飥、豬肉餺飥、炸公魚（ワカサギ）',
        queueTip: '超寬敞榻榻米座位區，小寶寶可以脫鞋坐地上超自在！建議 11:15 前抽號碼牌。',
        mapCode: '161 242 548*40',
        address: '山梨県南都留郡富士河口湖町船津1638-1',
        favorite: true,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'rest_3',
        name: 'ITADAKI TERRACE（御殿場 Outlet 美食廣場）',
        area: '御殿場',
        tags: ['兒童餐椅', '附設停車場', '推車可入內', '有兒童餐', '免久候'],
        mustOrder: '靜岡さわやか風漢堡排、親子烏龍麵、富士山海鮮丼',
        queueTip: '專設「親子矮沙發座區」＋旁邊就是五星育嬰室！11:30 前入座視野看富士山無敵。',
        mapCode: '50 403 275*17',
        address: '静岡県御殿場市深沢1312 Hill Side',
        favorite: false,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'rest_4',
        name: '炭焼きレストランさわやか（御殿場 Outlet 店）',
        area: '御殿場',
        tags: ['兒童餐椅', '附設停車場', '推車可入內', '有兒童餐'],
        mustOrder: '拳頭漢堡排（げんこつハンバーグ，給小孩吃可請店員全熟）、兒童餐附贈小玩具',
        queueTip: '超熱門！09:00 抵達 Outlet 先直奔發券機抽整理券，手機掃 QR 看叫號再去逛街。',
        mapCode: '50 403 275*17',
        address: '静岡県御殿場市深沢1312 Hill Side',
        favorite: true,
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'rest_5',
        name: '湖波（Konami）河口湖畔家常定食',
        area: '河口湖',
        tags: ['兒童餐椅', '榻榻米／包廂', '附設停車場', '免久候'],
        mustOrder: '綜合天婦羅定食、炸蝦飯、熱烏龍麵',
        queueTip: '面湖第一排景觀，有和室榻榻米座不怕小孩坐不住，長輩小孩都喜歡。',
        mapCode: '161 302 015*22',
        address: '山梨県南都留郡富士河口湖町浅川367-1',
        favorite: false,
        updatedAt: ts,
        deleted: false
      }
    ],

    shoppingPlaces: [
      {
        id: 'shop_place_1',
        name: '御殿場 Premium Outlets',
        type: 'Outlet 百貨',
        area: '御殿場',
        nursingGrade: '★★★★★（三區皆有，Hill Side 最新附微波爐）',
        hotWater: '70°C 以上專用調乳機（爸爸可進入）',
        strollerRental: '免費租借（Information Center，押金免／依現場數量）',
        taxFree: '多數品牌店內滿 ¥5,000 直接免稅（結帳出示護照正本）',
        parkingRule: '全場免費停車（不限時）',
        mapCode: '50 403 275*17',
        address: '静岡県御殿場市深沢1312',
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'shop_place_2',
        name: '西松屋 富士吉田店',
        type: '母嬰用品店',
        area: '河口湖／富士吉田',
        nursingGrade: '★★★☆☆（簡約哺乳室＋尿布台）',
        hotWater: '無調乳熱水機（建議自備保溫瓶）',
        strollerRental: '提供附嬰兒座椅的購物推車免費使用',
        taxFree: '無退稅（但價格已極度親民，衣服常 ¥399–¥899）',
        parkingRule: '店門口平面停車場全程免費',
        mapCode: '161 217 485*77',
        address: '山梨県富士吉田市上吉田東2-1-25',
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'shop_place_3',
        name: 'LaLaport 沼津（阿卡將本舖 Akachan Honpo）',
        type: '大型百貨＋母嬰專賣',
        area: '沼津（富士南側）',
        nursingGrade: '★★★★★（3F 阿卡將內＆全館多處頂級育嬰室）',
        hotWater: '70°C 調乳熱水器＋溫水洗手台＋微波爐',
        strollerRental: '免費借用可愛角色推車（投 ¥100 歸還退幣）',
        taxFree: '阿卡將與多數專櫃滿 ¥5,000 退稅（3F 指定櫃檯／店內）',
        parkingRule: '平日免費、假日消費折抵最高免費 4–5 小時',
        mapCode: '50 021 384*12',
        address: '静岡県沼津市東椎路字東荒301-3',
        updatedAt: ts,
        deleted: false
      },
      {
        id: 'shop_place_4',
        name: '河口湖 BELL 購物中心（超商＋藥妝＋童裝）',
        type: '在地商場',
        area: '河口湖',
        nursingGrade: '★★★★☆（2F 設有育嬰室與尿布台）',
        hotWater: '2F 育嬰室附調乳用熱水',
        strollerRental: '1F 入口提供購物嬰兒推車',
        taxFree: '部分藥妝與服飾店支援免稅',
        parkingRule: '大型平面停車場免費停車',
        mapCode: '161 241 885*66',
        address: '山梨県南都留郡富士河口湖町船津2986',
        updatedAt: ts,
        deleted: false
      }
    ],

    shoppingList: [
      { id: 'buy_1', name: 'Pampers / Merries 拉拉褲尿布（當地用 1 包）', category: '寶寶補給', qty: 1, priceJpy: 1580, bought: false, note: '西松屋第一晚買', updatedAt: ts, deleted: false },
      { id: 'buy_2', name: '和光堂／貝親 寶寶副食品調理包（無肉款）', category: '寶寶補給', qty: 6, priceJpy: 160, bought: false, note: '外出餐廳加熱超方便', updatedAt: ts, deleted: false },
      { id: 'buy_3', name: '明治 Q 貝樂樂 Q 塊狀奶粉（外出條裝）', category: '寶寶補給', qty: 2, priceJpy: 680, bought: false, note: '藥妝店或西松屋補貨', updatedAt: ts, deleted: false },
      { id: 'buy_4', name: '寶寶防風刷毛外套／連帽斗篷', category: '童裝戰利品', qty: 1, priceJpy: 1980, bought: false, note: '西松屋 / Miki House Outlet', updatedAt: ts, deleted: false },
      { id: 'buy_5', name: '貝親牙刷、幼兒防蛀凝膠＆零食米餅', category: '寶寶補給', qty: 3, priceJpy: 450, bought: false, note: '阿卡將或藥妝店', updatedAt: ts, deleted: false },
      { id: 'buy_6', name: '富士山造型餅乾＆山梨麝香葡萄果凍（伴手禮）', category: '伴手禮', qty: 3, priceJpy: 1200, bought: false, note: '休息站或羽田免稅店買', updatedAt: ts, deleted: false }
    ],

    packingList: [
      // 自駕與出國證件
      { id: 'pack_1', text: '全家人護照正本（效期 6 個月以上）', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_2', text: '台灣汽車駕照「正本」', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_3', text: '台灣駕照「日文譯本」（監理所申請）', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_4', text: 'Visit Japan Web QR Code 離線截圖', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_5', text: '海外高回饋實體信用卡（租車＆加油用）＋日幣現金', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_6', text: '手機車用支架＆點菸器雙孔快充線', category: 'docs_drive', checked: false, updatedAt: ts, deleted: false },
      // 寶寶專屬
      { id: 'pack_7', text: '奶粉分裝盒／Q 貝塊狀奶粉（前 2 天份）', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_8', text: '奶瓶 × 3＋保溫瓶（裝 70°C 調乳熱水）', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_9', text: '折疊輕便推車＋推車掛勾＋收納袋', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_10', text: '尿布（搭機與首日份約 10 片）＋屁屁膏＋濕紙巾', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_11', text: '寶寶常備藥（退燒藥水、耳溫槍、過敏藥、防蚊貼）', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_12', text: '車上安撫玩具、貼紙書、最愛安撫巾與小餅乾', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_13', text: '食物剪刀、矽膠圍兜、吸管水杯', category: 'baby', checked: false, updatedAt: ts, deleted: false },
      // 共同必帶
      { id: 'pack_14', text: '日本 eSIM / 漫遊開通確認＆行動電源', category: 'shared', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_15', text: '輕量摺疊購物袋（日本超市／藥妝需自備）', category: 'shared', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_16', text: '成人常備藥（止痛藥、腸胃藥、暈車藥、OK繃）', category: 'shared', checked: false, updatedAt: ts, deleted: false },
      // 老公
      { id: 'pack_17', text: '太陽眼鏡（富士山晴天自駕必備防眩光）', category: 'husband', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_18', text: '好走防滑運動鞋與換洗衣物', category: 'husband', checked: false, updatedAt: ts, deleted: false },
      // 老婆
      { id: 'pack_19', text: '高保濕保養品、護唇膏、護手霜（日本極乾燥）', category: 'wife', checked: false, updatedAt: ts, deleted: false },
      { id: 'pack_20', text: '隨身斜背媽媽包（放護照、濕紙巾與手機）', category: 'wife', checked: false, updatedAt: ts, deleted: false }
    ],

    smartPackingDismissed: [], // 紀錄使用者點擊「忽略」的智慧推薦 ID
    routePlanner: createDemoRoutePlanner(ts),
    integrations: loadLocalIntegrations(),
    sakuraTracker: createDefaultSakuraTracker(ts),
    preferences: createDefaultPreferences(ts)
  };
}

/**
 * 產生示範「行程預排樹枝圖（動態多方案 Plan A / B / C / D...）」分支決策資料
 */
export function createDemoRoutePlanner(ts = nowIso()) {
  return {
    id: 'planner_main',
    updatedAt: ts,
    appliedLabel: '富士山晴天絕景 (Plan A) ＋ 御殿場 Outlet 經典 (Plan A)',
    appliedAt: ts,
    trunkTitle: 'Day 1 主幹出發（共用固定路線）',
    trunkSubtitle: '羽田取車 → 海老名 SA 補給 → 西松屋買尿布 → 入住河口湖飯店',
    branches: [
      {
        id: 'branch_fuji_weather',
        afterDay: 1,
        targetDays: [2, 3],
        decisionTitle: 'Day 1 結束後・富士山能見度與主題分岔點',
        decisionSubtitle: '可自由增減 Plan A / B / C / D…，左右手滑或點擊膠囊快速切換',
        selectedPlanId: 'plan_fuji_a',
        updatedAt: ts,
        deleted: false,
        plans: [
          {
            id: 'plan_fuji_a',
            code: 'Plan A',
            title: '☀️ 富士山晴天絕景方案',
            badge: '露臉率 ≥ 50% 首選',
            colorTag: '#E8927C',
            days: [2, 3],
            downstreamPath: 'Day 2 大石公園＋湯瑪士樂園 → Day 3 富士野生動物園 → 入住御殿場',
            summary: '趁晴天早起順光拍富士山與逆富士，下午玩湯瑪士樂園，Day 3 開車進富士野生動物園看動物。',
            updatedAt: ts,
            items: [
              {
                day: 2, time: '09:00', title: '河口湖大石公園（富士山湖景散步＆霜淇淋）', category: '親子景點',
                address: '山梨県南都留郡富士河口湖町大石2585', mapCode: '161 360 444*25', lat: 35.5227, lng: 138.7455,
                parking: '免費大型平面停車場（早點到免排隊）',
                notes: '上午順光拍富士山最清楚！步道全平緩推車超順，自然生活館有乾淨廁所與尿布台。',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '11:30', title: 'ほうとう不動 東戀路店（超人氣餺飥麵）', category: '親子美食',
                address: '山梨県南都留郡富士河口湖町船津東恋路2458', mapCode: '161 241 667*63', lat: 35.4906, lng: 138.7586,
                parking: '店旁超大免費停車場',
                notes: '白色雲朵造型建築超吸睛！11:30 前到免排隊；南瓜蔬菜湯頭清甜超適合分給寶寶吃。',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '14:00', title: '富士急樂園・湯瑪士樂園（Thomas Land）', category: '親子景點',
                address: '山梨県富士吉田市新西原5-6-1', mapCode: '161 215 113*28', lat: 35.4871, lng: 138.7805,
                parking: '第一停車場（收費，離湯瑪士園區入口近）',
                notes: '免費入園可單買湯瑪士設施券！園內育嬰室有獨立哺乳間、70°C 調乳熱水與微波爐。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '17:00', title: '回飯店室內溫水泳池戲水＆溫泉放鬆', category: '住宿休息',
                address: '山梨県南都留郡富士河口湖町浅川1165-1', mapCode: '161 302 254*12', lat: 35.5122, lng: 138.7745,
                parking: '飯店免費停車場',
                notes: '記得幫寶寶穿上防水游泳尿布，游完泳直接在飯店洗烘衣機洗好泳衣超方便。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 3, time: '09:30', title: '富士野生動物園 Fuji Safari Park', category: '親子景點',
                address: '静岡県裾野市須山字藤原2255-27', mapCode: '50 383 688*41', lat: 35.2588, lng: 138.8075,
                parking: '園區免費停車場，也可直接開租來的車進猛獸區！',
                notes: '自駕直接開進動物區寶寶完全不怕風吹日曬！另外可去互動牧場餵小馬與水豚。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 3, time: '13:30', title: '時之栖／御殿場高原 親子景觀午餐', category: '親子美食',
                address: '静岡県御殿場市神山719', mapCode: '50 245 771*82', lat: 35.2494, lng: 138.9183,
                parking: '大片免費平面停車場',
                notes: '腹地寬廣好跑跳，餐廳提供兒童椅、兒童餐與乾淨育嬰室。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 3, time: '15:30', title: '入住御殿場溫泉渡假飯店（富士景觀房）', category: '住宿休息',
                address: '静岡県御殿場市深沢1312', mapCode: '50 403 335*44', lat: 35.3075, lng: 138.9612,
                parking: '飯店免費停車場（離 Outlet 只要 3 分鐘）',
                notes: '位置超近御殿場 Outlet，隔天一早退房直接開門衝戰利品！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              }
            ]
          },
          {
            id: 'plan_fuji_b',
            code: 'Plan B',
            title: '🌧️ 雨天／起霧親子室內備案',
            badge: '全室內推車免淋雨',
            colorTag: '#7FA68A',
            days: [2, 3],
            downstreamPath: 'Day 2 音樂盒之森＋BELL 商場＋飯店泳池 → Day 3 LaLaport 沼津阿卡將 → 御殿場',
            summary: '下雨或大霧看不到富士山時秒切換！全程室內景點、大型商場育嬰室與飯店溫水泳池，爸媽小孩都輕鬆。',
            updatedAt: ts,
            items: [
              {
                day: 2, time: '09:30', title: '河口湖音樂盒之森美術館（室內音樂廳＆童話莊園）', category: '親子景點',
                address: '山梨県南都留郡富士河口湖町河口3077-20', mapCode: '161 332 456*81', lat: 35.5218, lng: 138.7652,
                parking: '免費大型停車場',
                notes: '室內大型自動演奏管風琴＋沙畫表演，下雨撐傘短距離移動即可，有尿布台與乾淨洗手間。',
                tags: { nursingRoom: true, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '12:00', title: '甲州ほうとう小作 河口湖店（榻榻米避雨吃熱湯）', category: '親子美食',
                address: '山梨県南都留郡富士河口湖町船津1638-1', mapCode: '161 242 548*40', lat: 35.4959, lng: 138.7615,
                parking: '店前免費平面停車場',
                notes: '寬敞榻榻米區讓寶寶脫鞋放風，熱呼呼南瓜餺飥麵超暖胃！',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '14:30', title: '河口湖 BELL 購物中心＋OGINO 超市買草莓', category: '母嬰採買',
                address: '山梨県南都留郡富士河口湖町船津2986', mapCode: '161 241 885*66', lat: 35.4932, lng: 138.7589,
                parking: '免費大型停車場',
                notes: '全室內採買藥妝、童裝與日本草莓，2F 設有育嬰室與調乳熱水。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '16:30', title: '提早回飯店玩室內溫水泳池＆貸切溫泉', category: '住宿休息',
                address: '山梨県南都留郡富士河口湖町浅川1165-1', mapCode: '161 302 254*12', lat: 35.5122, lng: 138.7745,
                parking: '飯店免費停車場',
                notes: '雨天最棒的享受就是直接在溫暖室內泳池戲水＋泡貸切風呂！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 3, time: '10:00', title: 'LaLaport 沼津＆3F 阿卡將本舖（全室內親子天堂）', category: '母嬰採買',
                address: '静岡県沼津市東椎路字東荒301-3', mapCode: '50 021 384*12', lat: 35.1157, lng: 138.8394,
                parking: '商場大型立體免費／折抵停車場（下雨不淋濕）',
                notes: '頂級五星育嬰室＋阿卡將本舖＋室內兒童遊戲區，吃逛買一次搞定！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 3, time: '16:00', title: '入住御殿場溫泉渡假飯店（泡木之花之湯）', category: '住宿休息',
                address: '静岡県御殿場市深沢1312', mapCode: '50 403 335*44', lat: 35.3075, lng: 138.9612,
                parking: '飯店免費停車場',
                notes: '輕鬆入住休息，準備隔天採買或看放晴後的富士山！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              }
            ]
          },
          {
            id: 'plan_fuji_c',
            code: 'Plan C',
            title: '🐄 朝霧高原牧場＆箱根海賊船慢遊',
            badge: '大自然放電・避人潮',
            colorTag: '#D4A359',
            days: [2, 3],
            downstreamPath: 'Day 2 朝霧高原馬飼野牧場＋白絲瀑布 → Day 3 箱根蘆之湖海賊船 → 御殿場',
            summary: '避開熱門遊樂園排隊潮！去朝霧高原超大草皮餵牛羊、吃超濃鮮奶霜淇淋，隔天順遊箱根搭海賊船。',
            updatedAt: ts,
            items: [
              {
                day: 2, time: '09:30', title: '朝霧高原・馬飼野牧場（餵小羊＆濃郁鮮奶霜淇淋）', category: '親子景點',
                address: '静岡県富士宮市内野1327-1', mapCode: '161 012 442*71', lat: 35.3519, lng: 138.5892,
                parking: '免費大型平面停車場',
                notes: '草皮無敵寬闊看超大富士山！有哺乳室、兒童廁所與超好推車的牧場步道。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '13:30', title: '朝霧高原道之驛（當地鮮奶冰淇淋＆午餐）', category: '親子美食',
                address: '静岡県富士宮市根原字宝山492-14', mapCode: '161 161 522*14', lat: 35.4178, lng: 138.5877,
                parking: '道之驛免費平面停車場',
                notes: '自駕休息超方便，餐廳有兒童椅與超乾淨的多功能尿布台廁所。',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 2, time: '16:00', title: '回河口湖飯店泡貸切溫泉＆室內泳池', category: '住宿休息',
                address: '山梨県南都留郡富士河口湖町浅川1165-1', mapCode: '161 302 254*12', lat: 35.5122, lng: 138.7745,
                parking: '飯店免費停車場',
                notes: '放電一整天回飯店吃晚餐放鬆！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 3, time: '10:00', title: '箱根蘆之湖海賊船（桃源台港 ↔ 元箱根港）', category: '親子景點',
                address: '神奈川県足柄下郡箱根町元箱根164', mapCode: '57 254 441*30', lat: 35.2377, lng: 138.9935,
                parking: '桃源台港大型停車場',
                notes: '小朋友看到超帥海賊船會超興奮！船艙內推車可直接推進去。',
                tags: { nursingRoom: true, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 3, time: '15:30', title: '入住御殿場溫泉渡假飯店（富士景觀房）', category: '住宿休息',
                address: '静岡県御殿場市深沢1312', mapCode: '50 403 335*44', lat: 35.3075, lng: 138.9612,
                parking: '飯店免費停車場',
                notes: '從箱根開過來只要 25 分鐘超順路！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              }
            ]
          }
        ]
      },
      {
        id: 'branch_final_days',
        afterDay: 3,
        targetDays: [4, 5],
        decisionTitle: 'Day 3 結束後・採買衝刺 vs 湖畔慢活分岔點',
        decisionSubtitle: '決定後兩天要大逛 Outlet、山中湖遊船放風，或溫泉慢旅早返羽田',
        selectedPlanId: 'plan_end_a',
        updatedAt: ts,
        deleted: false,
        plans: [
          {
            id: 'plan_end_a',
            code: 'Plan A',
            title: '🛍️ 御殿場 Outlet＋忍野八海經典線',
            badge: '採買＋經典必去',
            colorTag: '#E8927C',
            days: [4, 5],
            downstreamPath: 'Day 4 御殿場 Outlet＋山中湖白鳥濱 → Day 5 忍野八海＋足柄 SA → 羽田還車',
            summary: '一早開門逛御殿場 Premium Outlets，傍晚看天鵝夕陽，Day 5 順遊忍野八海再從容返台。',
            updatedAt: ts,
            items: [
              {
                day: 4, time: '10:00', title: '御殿場 Premium Outlets（夫妻輪流逛＋兒童遊戲區）', category: '逛街採買',
                address: '静岡県御殿場市深沢1312', mapCode: '50 403 275*17', lat: 35.3073, lng: 138.9628,
                parking: '場內超大免費停車場（建議停 P4 或 Hill Side）',
                notes: 'Hill Side 區有超新育嬰室、70°C 調乳機、兒童小樂園與富士山景！服務台可免費借推車。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 4, time: '12:30', title: 'ITADAKI TERRACE 美食廣場（看富士山吃飯）', category: '親子美食',
                address: '御殿場 Premium Outlets Hill Side 區域', mapCode: '50 403 275*17', lat: 35.3082, lng: 138.9648,
                parking: 'Outlet 免費停車場',
                notes: '設有專屬親子矮桌區、大量兒童餐椅、洗手台與旁邊就是育嬰室。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 4, time: '16:00', title: '山中湖白鳥濱（餵天鵝＆看夕陽富士山）', category: '親子景點',
                address: '山梨県南都留郡山中湖村平野', mapCode: '161 131 446*33', lat: 35.4243, lng: 138.8986,
                parking: '湖畔免費停車空地',
                notes: '小朋友超愛看大白鳥！湖邊風大，下車前記得幫寶寶套上防風外套與帽子。',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: false, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '09:30', title: '忍野八海輕鬆散步＆買富士山伴手禮', category: '親子景點',
                address: '山梨県南都留郡忍野村忍草', mapCode: '161 163 724*58', lat: 35.4601, lng: 138.8329,
                parking: '周邊收費停車場（約 ¥300/次）',
                notes: '早上人潮較少、泉水清澈見底可以看到大鯉魚；小橋略窄推車慢行即可。',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: false }
              },
              {
                day: 5, time: '12:00', title: '足柄休息站（EXPASA 足柄 上行）午餐＆最後補貨', category: '休息補給',
                address: '静岡県駿東郡小山町桑木603-18', mapCode: '50 498 511*22', lat: 35.3257, lng: 138.9834,
                parking: '高速休息站免費大停車場',
                notes: '返程往羽田必停！設備新穎，有獨立哺乳室、70°C 熱水與小小孩放風區。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '14:45', title: '加滿 Regular 油還車 → 羽田 T3 報到搭機', category: '自駕交通',
                address: '羽田機場租車還車點 → 第三航廈', mapCode: '3 116 584*55', lat: 35.5446, lng: 139.7671,
                parking: '還車門市免費接駁車直達 T3 出境層',
                notes: '保留最後一次加油收據給門市確認；T3 4F 有哺乳室與尿布台，起飛前先換好尿布！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              }
            ]
          },
          {
            id: 'plan_end_b',
            code: 'Plan B',
            title: '🦢 山中湖慢活放電＋羽田從容返台線',
            badge: '小孩放電・不趕車',
            colorTag: '#7FA68A',
            days: [4, 5],
            downstreamPath: 'Day 4 山中湖白鳥號遊船＋花之都公園 → Day 5 提早還車逛羽田江戶小路',
            summary: '適合小孩體力滿滿或想放慢腳步！搭超可愛白鳥號遊船看富士山，Day 5 睡飽直奔羽田吃飯免塞車。',
            updatedAt: ts,
            items: [
              {
                day: 4, time: '10:00', title: '山中湖「白鳥之湖號」觀光遊船', category: '親子景點',
                address: '山梨県南都留郡山中湖村旭日丘506', mapCode: '161 070 434*15', lat: 35.4114, lng: 138.8672,
                parking: '碼頭免費大型停車場',
                notes: '船艙內有兒童專屬駕駛座與木質球池風座位，小朋友搭 25 分鐘超開心！',
                tags: { nursingRoom: false, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 4, time: '12:30', title: '山中湖畔森之驛＆親子午餐', category: '親子美食',
                address: '山梨県南都留郡山中湖村旭日丘506-296', mapCode: '161 070 434*15', lat: 35.4119, lng: 138.8661,
                parking: '免費平面停車場',
                notes: '乾淨明亮、備有尿布台與好推車動線，買山中湖限定富士山土產。',
                tags: { nursingRoom: true, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 4, time: '14:30', title: '山中湖花之都公園（超大草皮跑跳放風）', category: '親子景點',
                address: '山梨県南都留郡山中湖村山中1650', mapCode: '161 101 236*52', lat: 35.4368, lng: 138.8473,
                parking: '收費平面停車場（¥300）',
                notes: '推車非常好推、還有室內全天候溫室花房，讓寶寶盡情放電上車秒睡！',
                tags: { nursingRoom: true, hotWater70: false, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '10:30', title: 'EXPASA 足柄休息站（早午餐＋最後伴手禮）', category: '休息補給',
                address: '静岡県駿東郡小山町桑木603-18', mapCode: '50 498 511*22', lat: 35.3257, lng: 138.9834,
                parking: '高速休息站免費大停車場',
                notes: '避開午後東名高速塞車潮，輕鬆餵奶換尿布。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '13:30', title: '提早還車 → 羽田 T3 江戶小路吃拉麵＋展望台看飛機', category: '自駕交通',
                address: '羽田機場第三航廈 4F 江戶小路＆5F 展望台', mapCode: '3 116 584*55', lat: 35.5446, lng: 139.7671,
                parking: '還車門市免費接駁車直達 T3',
                notes: '早到機場超從容！帶小孩去 5F 看飛機起降放電，上飛機更好睡。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              }
            ]
          },
          {
            id: 'plan_end_c',
            code: 'Plan C',
            title: '♨️ 橫濱麵包超人博物館＋海港輕鬆返台線',
            badge: '幼兒必尖叫・順路往羽田',
            colorTag: '#6E95AD',
            days: [4, 5],
            downstreamPath: 'Day 4 御殿場上午小逛 → 開往橫濱港未來 → Day 5 麵包超人博物館 → 羽田 25 分鐘',
            summary: '提前一天往橫濱移動，減少回程長途拉車壓力！Day 5 上午帶寶寶衝橫濱麵包超人博物館，離羽田只要 25 分鐘。',
            updatedAt: ts,
            items: [
              {
                day: 4, time: '10:00', title: '御殿場 Premium Outlets 快閃 3 小時採買', category: '逛街採買',
                address: '静岡県御殿場市深沢1312', mapCode: '50 403 275*17', lat: 35.3073, lng: 138.9628,
                parking: 'Outlet 免費停車場',
                notes: '精準採買鎖定品牌與童裝，吃完午餐出發往橫濱！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 4, time: '15:30', title: '橫濱紅磚倉庫＆港未來海景散步', category: '親子景點',
                address: '神奈川県横浜市中区新港1-1', mapCode: '8 677 624*41', lat: 35.4526, lng: 139.6429,
                parking: '周邊大型收費停車場',
                notes: '海風舒適、推車超好推，商場內有完善育嬰室。',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '10:00', title: '橫濱麵包超人兒童博物館（1–4 歲終極天堂）', category: '親子景點',
                address: '神奈川県横浜市西区みなとみらい6-2-9', mapCode: '8 737 224*55', lat: 35.4646, lng: 139.6279,
                parking: '地下附設專屬收費停車場',
                notes: '全室內超強育嬰室＋調乳熱水＋麵包超人烘焙坊，玩完開車 25 分鐘就到羽田還車！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
              },
              {
                day: 5, time: '14:30', title: '加滿油還車 → 羽田 T3 報到搭機', category: '自駕交通',
                address: '羽田機場第三航廈', mapCode: '3 116 584*55', lat: 35.5446, lng: 139.7671,
                parking: '還車接駁車直達 T3',
                notes: '從橫濱開往羽田不塞車超輕鬆！',
                tags: { nursingRoom: true, hotWater70: true, diaperTable: true, cleanToilet: true, strollerFriendly: true }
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
      }
    },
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
    }
  };
  for (const key of ['itinerary', 'mapPins', 'accommodation', 'restaurants', 'shoppingPlaces', 'shoppingList', 'packingList']) {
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
    carRental: pickNewer(local.tripInfo.carRental, remote.tripInfo.carRental)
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
