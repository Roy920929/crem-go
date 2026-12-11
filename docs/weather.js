/**
 * CREM Go! — Open-Meteo 即時富士山天氣模組（免 API Key）
 * 支援：河口湖、山中湖、御殿場 未來 7 天天氣、富士山露臉機率、親子洋蔥式穿衣建議、出發日 >7 天季節提醒與離線快取
 */

export const FUJI_SPOTS = [
  { id: 'fujigane', name: '富士ヶ嶺', elevation: '920m', lat: 35.4295, lng: 138.6062 },
  { id: 'yamanakako', name: '山中湖', elevation: '980m', lat: 35.4148, lng: 138.8758 },
  { id: 'gotemba', name: '御殿場', elevation: '450m', lat: 35.3088, lng: 138.9347 },
  { id: 'minamiashigara', name: '南足柄（早櫻）', elevation: '120m', lat: 35.3186, lng: 139.1045 },
  { id: 'yokohama', name: '橫濱馬車道', elevation: '15m', lat: 35.4508, lng: 139.6365 },
  { id: 'makuhari', name: '幕張', elevation: '10m', lat: 35.6485, lng: 140.0419 }
];

const WEATHER_CACHE_PREFIX = 'cremgo_weather_cache_v1_';

/**
 * WMO Weather Code 轉圖示與中文敘述
 */
export function decodeWeatherCode(code) {
  if (code === 0) return { icon: '☀️', label: '晴朗無雲' };
  if (code === 1) return { icon: '🌤️', label: '大致晴朗' };
  if (code === 2) return { icon: '⛅', label: '多雲時晴' };
  if (code === 3) return { icon: '☁️', label: '陰天多雲' };
  if (code === 45 || code === 48) return { icon: '🌫️', label: '山區起霧' };
  if ([51, 53, 55, 56, 57].includes(code)) return { icon: '🌦️', label: '毛毛細雨' };
  if ([61, 63, 65, 80, 81, 82].includes(code)) return { icon: '🌧️', label: '有雨' };
  if ([66, 67].includes(code)) return { icon: '🌨️', label: '凍雨濕冷' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: '❄️', label: '降雪' };
  if ([95, 96, 99].includes(code)) return { icon: '⛈️', label: '雷陣雨' };
  return { icon: '🌥️', label: '多雲' };
}

/**
 * 依據雲量與降水估算「🗻 富士山露臉機率」
 */
export function calcFujiVisibility(cloudCoverMean, rainProb) {
  let score = Math.round(100 - cloudCoverMean * 0.85 - rainProb * 0.25);
  score = Math.max(5, Math.min(98, score));
  let level = '低';
  let badgeClass = 'vis-low';
  let tip = '雲層偏厚，建議趁清晨剛日出時賭賭看短暫露臉。';
  if (score >= 70) {
    level = '超高 ✨';
    badgeClass = 'vis-high';
    tip = '能見度極佳！上午順光拍富士山與逆富士成功率最高。';
  } else if (score >= 45) {
    level = '中等';
    badgeClass = 'vis-mid';
    tip = '上午 9:00 前露臉機會最高，午後山區雲氣容易聚集。';
  }
  return { percent: score, level, badgeClass, tip };
}

/**
 * 依溫度、溫差、降雨與風速產生大人與小孩的穿衣建議
 */
export function buildClothingAdvice(days) {
  if (!days || days.length === 0) return null;
  const minTemp = Math.min(...days.map((d) => d.tempMin));
  const maxTemp = Math.max(...days.map((d) => d.tempMax));
  const maxDiff = Math.max(...days.map((d) => d.tempMax - d.tempMin));
  const maxRain = Math.max(...days.map((d) => d.rainProb));
  const maxWind = Math.max(...days.map((d) => d.windMax));

  let adult = '';
  let child = '';
  let gear = [];

  if (minTemp <= 5) {
    adult = '洋蔥式厚穿搭：發熱衣＋針織/刷毛中層＋防風羽絨外套，早晚極冷建議帶圍巾與毛帽。';
    child = '純棉長袖內搭＋保暖刷毛衣＋防風連帽羽絨外套；進出暖氣室內與車內好穿脫為主，避免過熱流汗。';
    gear.push('暖暖包', '推車防風保暖腳套', '寶寶毛帽與手套');
  } else if (minTemp <= 12) {
    adult = '長袖上衣＋輕羽絨或防風夾克，中午出太陽可單穿，日落後氣溫驟降需馬上添衣。';
    child = '透氣長袖＋防風刷毛背心＋連帽防風外套，湖邊風大可多備一條小毛毯蓋推車。';
    gear.push('防風連帽外套', '推車小毛毯');
  } else if (minTemp <= 19) {
    adult = '短袖／薄長袖搭配輕薄防風外套或針織開衫，舒適宜人但早晚微涼。';
    child = '薄長袖棉衣＋好穿脫薄防風外套，車上冷氣與湖畔風口記得隨時套上。';
    gear.push('薄防風外套', '遮陽帽');
  } else {
    adult = '透氣短袖為主＋一件超輕防曬／防風薄外套（山區室內與早晚仍比東京涼 3–5°C）。';
    child = '吸汗純棉短袖＋防曬薄外套，多帶 1–2 套備用替換衣物以防流汗。';
    gear.push('太陽眼鏡', '寶寶防曬乳', '遮陽帽');
  }

  if (maxRain >= 35) {
    gear.push('推車雨罩', '輕便折疊傘', '小孩防水鞋');
  }
  if (maxWind >= 22) {
    gear.push('防風小帽（湖邊陣風較強）');
  }

  return {
    minTemp,
    maxTemp,
    maxDiff: Math.round(maxDiff),
    maxRain,
    maxWind,
    adult,
    child,
    gear: Array.from(new Set(gear))
  };
}

/**
 * 若出發日在 7 天後，回傳富士山該月份氣候與早晚溫差提醒
 */
export function getSeasonalReminder(startDateStr) {
  if (!startDateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dep = new Date(`${startDateStr}T00:00:00`);
  if (Number.isNaN(dep.getTime())) return null;

  const diffDays = Math.ceil((dep - today) / (1000 * 60 * 60 * 24));
  if (diffDays <= 7) return null;

  const month = dep.getMonth() + 1;
  let seasonTitle = '';
  let tempRange = '';
  let tips = '';

  if (month === 12 || month <= 2) {
    seasonTitle = `${month} 月（冬季乾冷・富士山露臉機率全年最高！）`;
    tempRange = '富士五湖均溫約 -4°C ～ 8°C，早晚常在零度以下';
    tips = '日夜溫差常超過 10°C 且路面易結霜／降雪，務必預約雪胎！雖然寒冷但晴天率極高，看到雪白富士山的機率最棒。';
  } else if (month === 3) {
    seasonTitle = `3 月下旬（南足柄早櫻・橫濱櫻花季・山區清晨 0–5°C）`;
    tempRange = '富士ヶ嶺／山中湖清晨約 0°C ～ 5°C（白天 10–14°C）；橫濱約 7°C ～ 16°C';
    tips = '富士ヶ嶺與山中湖海拔近千公尺，清晨道路偶有結霜或殘雪，取車前請向租車公司確認是否需雪胎；Elio（1y11m）與 Milo（7m）採洋蔥式穿搭＋推車防風罩，橫濱海風大日落後體感也偏涼。';
  } else if (month >= 4 && month <= 5) {
    seasonTitle = `${month} 月（春季賞櫻與芝櫻・早晚溫差極大）`;
    tempRange = '河口湖均溫約 4°C ～ 19°C，山中湖海拔高再低 2–3°C';
    tips = '白天曬太陽很溫暖，但太陽一落山立刻降溫超過 10°C；洋蔥式穿法＋推車毛毯必備。';
  } else if (month >= 6 && month <= 8) {
    seasonTitle = `${month} 月（夏季避暑・午後山區易起雲雨）`;
    tempRange = '河口湖均溫約 15°C ～ 27°C（比東京涼爽 5°C）';
    tips = '6–7 月梅雨季與夏季午後容易起雲遮住富士山，建議上午 8–9 點前看富士山最清楚；推車雨罩與防曬都要準備。';
  } else {
    seasonTitle = `${month} 月（秋季紅葉與初雪・氣候宜人）`;
    tempRange = '河口湖均溫約 5°C ～ 20°C（11 月低溫逼近 0°C）';
    tips = '早晚涼意明顯、10 月底至 11 月賞楓人潮多，建議早出發避開塞車並帶足保暖防風外套。';
  }

  return {
    diffDays,
    month,
    seasonTitle,
    tempRange,
    tips
  };
}

/**
 * 抓取 Open-Meteo 7 天天氣預報（含每日雲量均值計算與離線快取）
 */
export async function fetchSpotWeather(spotId = 'fujigane') {
  const spot = FUJI_SPOTS.find((s) => s.id === spotId) || FUJI_SPOTS[0];
  const cacheKey = WEATHER_CACHE_PREFIX + spot.id;

  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${spot.lat}&longitude=${spot.lng}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max` +
    `&hourly=cloud_cover` +
    `&timezone=Asia%2FTokyo&forecast_days=7`;

  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const daily = data.daily;
    const hourlyCloud = data.hourly?.cloud_cover || [];
    const hourlyTime = data.hourly?.time || [];

    const days = daily.time.map((dateStr, idx) => {
      // 取該日白天（06:00–17:00）平均雲量以準確推估富士山可見度
      let cloudSum = 0;
      let cloudCnt = 0;
      for (let i = 0; i < hourlyTime.length; i++) {
        if (hourlyTime[i].startsWith(dateStr)) {
          const hour = Number(hourlyTime[i].slice(11, 13));
          if (hour >= 6 && hour <= 17) {
            cloudSum += hourlyCloud[i] ?? 50;
            cloudCnt++;
          }
        }
      }
      const cloudMean = cloudCnt > 0 ? Math.round(cloudSum / cloudCnt) : 45;
      const rainProb = daily.precipitation_probability_max?.[idx] ?? 0;
      const tempMax = Math.round(daily.temperature_2m_max?.[idx] ?? 15);
      const tempMin = Math.round(daily.temperature_2m_min?.[idx] ?? 5);
      const windMax = Math.round(daily.wind_speed_10m_max?.[idx] ?? 10);
      const code = daily.weather_code?.[idx] ?? 2;
      const weatherInfo = decodeWeatherCode(code);
      const visibility = calcFujiVisibility(cloudMean, rainProb);

      const dObj = new Date(`${dateStr}T00:00:00`);
      const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
      const shortDate = `${dObj.getMonth() + 1}/${dObj.getDate()}`;
      const weekday = `週${weekdays[dObj.getDay()]}`;

      return {
        date: dateStr,
        shortDate,
        weekday,
        code,
        icon: weatherInfo.icon,
        label: weatherInfo.label,
        tempMax,
        tempMin,
        rainProb,
        windMax,
        cloudMean,
        visibility
      };
    });

    const advice = buildClothingAdvice(days);
    const payload = {
      spot,
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      days,
      advice
    };

    try {
      localStorage.setItem(cacheKey, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }

    return payload;
  } catch (err) {
    // 離線或抓取失敗時讀取本機快取
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        parsed.fromCache = true;
        return parsed;
      }
    } catch {
      // ignore
    }
    throw err;
  }
}
