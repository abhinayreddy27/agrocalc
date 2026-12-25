/**
 * AgroCalc 2.0 - Separate Live Weather & Live Mandi Dashboards
 * - Village Weather & 7-Day Rainfall Forecast (renderWeatherView)
 * - Telangana & India Mandi Market Prices (renderMandiView)
 * Never displays hardcoded MSP/reference numbers disguised as live rates.
 */
(function (global) {
  'use strict';

  const WEATHER_CACHE_KEY = 'agrocalc_weather_cache_v2';
  const MANDI_CACHE_KEY = 'agrocalc_mandi_cache_v1';
  const MANDI_HISTORY_KEY = 'agrocalc_mandi_history_v1';
  const MANDI_ALERTS_KEY = 'agrocalc_mandi_alerts_v1';
  const QUICK_VILLAGES = ['Suryapet', 'Warangal', 'Khammam', 'Nalgonda', 'Nizamabad', 'Karimnagar', 'Siddipet', 'Miryalaguda'];
  const STATES = ['Telangana', 'Andhra Pradesh', 'Maharashtra', 'Karnataka', 'Madhya Pradesh', 'Punjab', 'Tamil Nadu', 'ALL'];

  function recordMandiSnapshots(records, arrivalDate) {
    if (!Array.isArray(records) || !records.length) return;
    const hist = safeLSGet(MANDI_HISTORY_KEY) || {};
    const dt = String(arrivalDate || records[0]?.arrivalDate || '').trim() || new Date().toISOString().slice(0, 10);
    for (const r of records.slice(0, 80)) {
      const comm = String(r.commodity || '').trim();
      const mkt = String(r.market || '').trim();
      const price = Number(r.modalPrice);
      if (!comm || !mkt || !Number.isFinite(price) || price <= 0) continue;
      const key = `${comm.toLowerCase()}|${mkt.toLowerCase()}`;
      const list = Array.isArray(hist[key]) ? hist[key] : [];
      const rowDate = String(r.arrivalDate || dt).trim();
      if (!list.some((x) => x.date === rowDate)) {
        list.push({ date: rowDate, modalPrice: price, minPrice: Number(r.minPrice || 0), maxPrice: Number(r.maxPrice || 0), commodity: comm, market: mkt });
        hist[key] = list.slice(-30);
      }
    }
    safeLSSet(MANDI_HISTORY_KEY, hist);
  }

  function getMandiTrendSeries(commodityFilter, marketFilter) {
    const hist = safeLSGet(MANDI_HISTORY_KEY) || {};
    const cQ = String(commodityFilter || '').toLowerCase().trim();
    const mQ = String(marketFilter || '').toLowerCase().trim();
    const matched = Object.values(hist).filter((arr) => {
      if (!Array.isArray(arr) || !arr.length) return false;
      const sample = arr[0];
      return (!cQ || sample.commodity.toLowerCase().includes(cQ)) && (!mQ || sample.market.toLowerCase().includes(mQ));
    });
    matched.sort((a, b) => b.length - a.length);
    return matched[0] || [];
  }

  function renderMandiHistoryChartSvg(series, isTe) {
    if (!Array.isArray(series) || series.length < 2) {
      return `
        <div class="surface-subtle" style="padding:10px 12px; font-size:0.82rem; color:var(--muted);">
          📈 <strong>${isTe ? 'చారిత్రక ధరల గ్రాఫ్:' : 'Historical Price Trend:'}</strong>
          ${isTe
            ? 'నిజమైన రోజువారీ మార్కెట్ స్నాప్‌షాట్లు కనీసం 2 తేదీలు సేవ్ అయిన తర్వాత ఇక్కడ ట్రెండ్ గ్రాఫ్ చూపబడుతుంది (కల్పిత ధరలు చూపబడవు).'
            : 'Real historical price trend lines appear automatically once 2+ trading-day snapshots are recorded (AgroCalc never fabricates historical points).'}
        </div>
      `;
    }
    const pts = series.slice(-14);
    const prices = pts.map((p) => Number(p.modalPrice || 0));
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const span = Math.max(100, maxP - minP);
    const w = 640, h = 150, padX = 36, padY = 24;
    const coords = pts.map((p, i) => {
      const x = padX + (i / Math.max(1, pts.length - 1)) * (w - padX * 2);
      const y = h - padY - ((Number(p.modalPrice) - minP) / span) * (h - padY * 2);
      return { x: Math.round(x), y: Math.round(y), ...p };
    });
    const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x},${c.y}`).join(' ');
    return `
      <div style="margin-top:0.75rem;">
        <div style="font-size:0.82rem; font-weight:700; margin-bottom:4px;">📈 ${global.escapeHtml(pts[0].commodity)} — ${global.escapeHtml(pts[0].market)} (${pts.length} ${isTe ? 'నమోదు చేసిన తేదీలు' : 'recorded trading dates'})</div>
        <svg viewBox="0 0 ${w} ${h}" class="chart-bars-svg" role="img" aria-label="Observed Mandi Price History">
          <path d="${pathD}" fill="none" stroke="#087F5B" stroke-width="2.5" />
          ${coords.map((c) => `
            <circle cx="${c.x}" cy="${c.y}" r="4" fill="#087F5B" />
            <text x="${c.x}" y="${c.y - 8}" text-anchor="middle" font-size="9" font-weight="700" fill="#064E3B">₹${c.modalPrice}</text>
            <text x="${c.x}" y="${h - 6}" text-anchor="middle" font-size="8.5" fill="#64748b">${global.escapeHtml(String(c.date).slice(0, 5))}</text>
          `).join('')}
        </svg>
      </div>
    `;
  }

  function getPriceAlerts() {
    const arr = safeLSGet(MANDI_ALERTS_KEY);
    return Array.isArray(arr) ? arr : [];
  }

  function evaluatePriceAlerts(records) {
    const alerts = getPriceAlerts();
    if (!alerts.length || !Array.isArray(records) || !records.length) return [];
    const hits = [];
    for (const a of alerts) {
      const cQ = String(a.commodity || '').toLowerCase().trim();
      const target = Number(a.targetPrice || 0);
      if (!cQ || target <= 0) continue;
      const matches = records.filter((r) => String(r.commodity || '').toLowerCase().includes(cQ) && Number(r.modalPrice) >= target);
      if (matches.length > 0) {
        const best = matches.slice().sort((x, y) => Number(y.modalPrice) - Number(x.modalPrice))[0];
        hits.push({ alert: a, match: best });
      }
    }
    return hits;
  }

  let currentWeather = null;
  let currentMandi = null;
  let lastWeatherQuery = 'Suryapet';
  let lastMandiFilters = { state: 'Telangana', district: '', commodity: '' };

  function isLocalPreviewEnv() {
    const h = global.location?.hostname || '';
    const p = global.location?.protocol || '';
    return h === 'localhost' || h === '127.0.0.1' || p === 'file:';
  }

  function isStaleIso(isoStr, maxHours = 6) {
    if (!isoStr) return false;
    const ms = Date.parse(isoStr);
    if (!Number.isFinite(ms)) return false;
    return (Date.now() - ms) > maxHours * 3600000;
  }

  async function fetchJsonWithRetry(url, timeoutMs = 8000, retries = 1) {
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
        const res = await fetch(url, { cache: 'no-cache', signal: ctrl ? ctrl.signal : undefined });
        if (timer) clearTimeout(timer);
        if (res.status >= 500 && attempt < retries) continue;
        return res;
      } catch (err) {
        lastErr = err;
        if (attempt >= retries) throw lastErr;
      }
    }
    throw lastErr || new Error('Network error');
  }

  function safeLSGet(key) {
    try {
      const raw = global.localStorage?.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function safeLSSet(key, val) {
    try {
      global.localStorage?.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function decodeWeatherCode(code, isTe) {
    const c = Number(code);
    if (c === 0) return { icon: '☀️', label: isTe ? 'నిర్మల ఆకాశం' : 'Clear Sky' };
    if (c === 1 || c === 2) return { icon: '🌤️', label: isTe ? 'పాక్షిక మేఘావృతం' : 'Partly Cloudy' };
    if (c === 3) return { icon: '☁️', label: isTe ? 'మేఘావృతం' : 'Overcast' };
    if (c === 45 || c === 48) return { icon: '🌫️', label: isTe ? 'పొగమంచు' : 'Fog / Mist' };
    if (c >= 51 && c <= 57) return { icon: '🌦️', label: isTe ? 'చిరు జల్లులు' : 'Drizzle' };
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return { icon: '🌧️', label: isTe ? 'వర్షం' : 'Rain / Showers' };
    if (c >= 95) return { icon: '⛈️', label: isTe ? 'ఉరుములతో వర్షం' : 'Thunderstorm' };
    return { icon: '🌡️', label: isTe ? 'సాధారణ వాతావరణం' : 'Normal Weather' };
  }

  function buildWeatherAdvisories(todayRain, rainProbPct, windKmh, tempMax, humidity, isTe) {
    const out = [];
    if (todayRain >= 35) {
      out.push(isTe
        ? 'భారీ వర్ష సూచన: కోసిన ధాన్యం/మిర్చి కుప్పలపై టార్పాలిన్ కప్పి, పొలంలో నీటి కాలువలు తెరవండి.'
        : 'Heavy rain expected: cover harvested paddy/chilli heaps with tarpaulins and open field drainage channels.');
    } else if (todayRain >= 5 || rainProbPct >= 60) {
      out.push(isTe
        ? `వర్షం వచ్చే అవకాశం (${rainProbPct || 60}%): పిచికారీ (Spraying) మరియు యూరియా వేయడం వాయిదా వేయండి.`
        : `Rain likely (${rainProbPct || 60}% chance): pause foliar spraying and delay urea top-dressing before rain.`);
    }
    if (windKmh >= 20) {
      out.push(isTe
        ? `గాలి వేగం ఎక్కువ (${Math.round(windKmh)} km/h): మందు వృథా కాకుండా పిచికారీ ఆపండి.`
        : `High wind speed (${Math.round(windKmh)} km/h): avoid pesticide spraying to prevent chemical drift.`);
    }
    if (tempMax >= 38) {
      out.push(isTe
        ? `అధిక ఎండ (${tempMax}°C): ఆవిరి నష్టం తగ్గించడానికి ఉదయం లేదా సాయంత్రం తడి ఇవ్వండి.`
        : `High heat stress (${tempMax}°C): schedule irrigation in early morning or late evening to reduce evaporation.`);
    }
    if (humidity >= 80 && tempMax >= 22) {
      out.push(isTe
        ? `అధిక తేమ (${humidity}%): వరి అగ్గితెగులు (Blast), మిర్చి బూడిద/ఆకుమచ్చ రోగాలను గమనించండి.`
        : `High humidity alert (${humidity}%): monitor paddy blast, chilli anthracnose & fungal leaf spots closely.`);
    }
    if (!out.length) {
      out.push(isTe
        ? 'పిచికారీ, కలుపు నివారణ మరియు ధాన్యం ఆరబెట్టడానికి అనుకూల వాతావరణం ఉంది.'
        : 'Favourable field weather for spraying, intercultural operations, and grain drying.');
    }
    return out;
  }

  function pickBestIndianGeo(results, query) {
    if (!Array.isArray(results) || results.length === 0) return null;
    const qNorm = String(query || '').trim().toLowerCase();
    const rankMap = { PPLC: 5, PPLA: 4, PPLA2: 3, PPLA3: 2, PPL: 1 };
    const scored = results.map((r) => {
      const name = String(r.name || '').toLowerCase();
      const admin1 = String(r.admin1 || '').toLowerCase();
      let score = (rankMap[r.feature_code] || 0) * 100;
      if (name === qNorm) score += 500;
      else if (name.startsWith(qNorm)) score += 200;
      if (admin1 === 'telangana' || admin1 === 'andhra pradesh') score += 120;
      score += Math.min(200, Math.log10(Math.max(10, Number(r.population || 0))) * 30);
      return { r, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0].r;
  }

  async function fetchVillageWeather(queryOrCoords) {
    const isTe = global.STATE?.lang === 'te';
    const qs = typeof queryOrCoords === 'string'
      ? `q=${encodeURIComponent(queryOrCoords)}`
      : `lat=${encodeURIComponent(queryOrCoords.lat)}&lon=${encodeURIComponent(queryOrCoords.lon)}&q=${encodeURIComponent(queryOrCoords.label || 'My Village')}`;

    // 1. Try /api/weather with timeout & retry (avoid bogus JSON parse on static localhost 404)
    if (global.location?.protocol !== 'file:') {
      try {
        const res = await fetchJsonWithRetry(`/api/weather?${qs}`, 8000, 1);
        const ct = res.headers?.get?.('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.ok) {
            currentWeather = data;
            safeLSSet(WEATHER_CACHE_KEY, data);
            return data;
          }
          if (data && data.error && res.status === 404) {
            currentWeather = { ok: false, status: data.status || 'not_found', error: data.error, source: data.source || 'Weather API' };
            return currentWeather;
          }
        }
      } catch {}
    }

    // 2. Direct Open-Meteo Meteorological API fallback (works on localhost preview, file://, & client network)
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      try {
        let lat = null, lon = null, locName = '', locDistrict = '', locState = 'India';
        if (typeof queryOrCoords === 'object' && queryOrCoords !== null && Number.isFinite(queryOrCoords.lat) && Number.isFinite(queryOrCoords.lon)) {
          lat = queryOrCoords.lat;
          lon = queryOrCoords.lon;
          locName = queryOrCoords.label || `GPS (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
          try {
            const revRes = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
            const rev = await revRes.json();
            if (rev && (rev.city || rev.locality)) {
              locName = rev.city || rev.locality;
              locDistrict = rev.localityInfo?.administrative?.[2]?.name || rev.principalSubdivision || '';
              locState = rev.principalSubdivision || 'India';
            }
          } catch {}
        } else if (typeof queryOrCoords === 'string' && queryOrCoords.trim()) {
          const qText = queryOrCoords.trim();
          lastWeatherQuery = qText;
          const gRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(qText)}&count=8&language=en&format=json&countryCode=IN`);
          const gJson = await gRes.json();
          const place = pickBestIndianGeo(gJson?.results || [], qText);
          if (!place) {
            currentWeather = {
              ok: false,
              status: 'not_found',
              source: 'Open-Meteo Geocoding',
              error: isTe ? `"${qText}" ప్రాంతం కనుగొనబడలేదు. దగ్గరలోని పట్టణం లేదా మండలం పేరు ప్రయత్నించండి.` : `Location "${qText}" not found in India. Try a nearby town or district.`
            };
            return currentWeather;
          }
          lat = place.latitude;
          lon = place.longitude;
          // Keep clean user spelling if Open-Meteo returns diacritic transliteration (e.g. Suriāpet vs Suryapet)
          const asciiApiName = String(place.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          locName = asciiApiName === qText.toLowerCase() ? qText : place.name;
          locDistrict = place.admin2 || '';
          locState = place.admin1 || 'India';
        }

        if (lat !== null && lon !== null) {
          const wRes = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
            `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,wind_speed_10m,wind_direction_10m,weather_code` +
            `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max` +
            `&timezone=Asia%2FKolkata&forecast_days=7`
          );
          const wJson = await wRes.json();
          if (wRes.ok && wJson.current) {
            const cur = wJson.current;
            const dly = wJson.daily || {};
            const dailyList = (dly.time || []).map((d, idx) => ({
              date: d,
              weatherCode: dly.weather_code?.[idx] ?? null,
              tempMaxC: dly.temperature_2m_max?.[idx] ?? null,
              tempMinC: dly.temperature_2m_min?.[idx] ?? null,
              rainMm: dly.precipitation_sum?.[idx] ?? 0,
              rainProbPct: dly.precipitation_probability_max?.[idx] ?? null,
              windMaxKmh: dly.wind_speed_10m_max?.[idx] ?? null
            }));

            const todayRain = Number(dailyList[0]?.rainMm ?? cur.rain ?? 0);
            const todayProb = Number(dailyList[0]?.rainProbPct ?? 0);
            const todayWind = Math.max(Number(cur.wind_speed_10m || 0), Number(dailyList[0]?.windMaxKmh || 0));
            const todayMax = Number(dailyList[0]?.tempMaxC ?? cur.temperature_2m ?? 0);
            const curHum = Number(cur.relative_humidity_2m || 0);

            const directData = {
              ok: true,
              status: 'live',
              source: 'Open-Meteo Forecast API (Direct WMO Model)',
              lastUpdated: new Date().toISOString(),
              location: { name: locName, district: locDistrict, state: locState, lat, lon },
              current: {
                tempC: cur.temperature_2m,
                feelsLikeC: cur.apparent_temperature ?? null,
                humidityPct: cur.relative_humidity_2m,
                rainMm: cur.rain ?? cur.precipitation ?? 0,
                windKmh: cur.wind_speed_10m,
                windDirDeg: cur.wind_direction_10m ?? null,
                weatherCode: cur.weather_code
              },
              daily: dailyList,
              advisories: buildWeatherAdvisories(todayRain, todayProb, todayWind, todayMax, curHum, false)
            };
            currentWeather = directData;
            safeLSSet(WEATHER_CACHE_KEY, directData);
            return directData;
          }
        }
      } catch {}
    }

    const cached = safeLSGet(WEATHER_CACHE_KEY);
    if (cached && cached.ok) {
      currentWeather = Object.assign({}, cached, {
        status: 'cached',
        cachedOffline: true,
        isStale: isStaleIso(cached.lastUpdated || cached.fetchedAt, 6)
      });
      return currentWeather;
    }

    currentWeather = {
      ok: false,
      status: 'unavailable',
      source: 'Open-Meteo / IMD Weather Service',
      error: isTe ? 'వాతావరణ API అందుబాటులో లేదు లేదా ఆఫ్‌లైన్‌లో ఉన్నారు.' : 'Weather API unreachable or offline.'
    };
    return currentWeather;
  }

  async function fetchMandiPrices(filters) {
    lastMandiFilters = Object.assign({}, lastMandiFilters, filters);
    const qs = new URLSearchParams({
      state: filters.state || 'Telangana',
      district: filters.district || '',
      market: filters.market || '',
      commodity: filters.commodity || '',
      limit: String(filters.limit || 200)
    });

    if (global.location?.protocol !== 'file:') {
      try {
        const res = await fetchJsonWithRetry(`/api/mandi?${qs.toString()}`, 9000, 1);
        const ct = res.headers?.get?.('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json();
          if (res.ok || data?.status === 'unconfigured') {
            if (data.ok && Array.isArray(data.records) && data.records.length > 0) {
              recordMandiSnapshots(data.records, data.arrivalDate);
              if (!filters.district && !filters.commodity) {
                safeLSSet(`${MANDI_CACHE_KEY}:${filters.state || 'Telangana'}`, data);
              }
            }
            currentMandi = data;
            return data;
          }
        }
      } catch {}
    }

    if (isLocalPreviewEnv()) {
      try {
        const localRes = await fetch(`http://127.0.0.1:3456/api/mandi?${qs.toString()}`, { cache: 'no-cache' });
        const localData = await localRes.json();
        if (localData) {
          if (localData.ok && Array.isArray(localData.records) && localData.records.length > 0 && !filters.district && !filters.commodity) {
            safeLSSet(`${MANDI_CACHE_KEY}:${filters.state || 'Telangana'}`, localData);
          }
          currentMandi = localData;
          return localData;
        }
      } catch {}
    }

    const cached = safeLSGet(`${MANDI_CACHE_KEY}:${filters.state || 'Telangana'}`);
    if (cached && cached.ok && Array.isArray(cached.records) && cached.records.length > 0) {
      currentMandi = Object.assign({}, cached, {
        status: 'cached',
        isStale: isStaleIso(cached.lastUpdated || cached.fetchedAt, 24)
      });
      return currentMandi;
    }

    currentMandi = {
      ok: false,
      status: 'unavailable',
      source: 'Dept. of Agricultural Marketing, Govt. of Telangana (tgmarketing)',
      records: [],
      message: 'Live mandi server unreachable. Connect online or run the local tracker on port 3456.'
    };
    return currentMandi;
  }

  function renderWeatherChartSvg(daily) {
    if (!Array.isArray(daily) || !daily.length) return '';
    const maxRain = Math.max(10, ...daily.map((d) => Number(d.rainMm || 0)));
    const w = 660;
    const h = 155;
    const colW = w / daily.length;

    const bars = daily.map((d, i) => {
      const rain = Number(d.rainMm || 0);
      const barH = Math.max(4, Math.round((rain / maxRain) * 82));
      const x = Math.round(i * colW + colW * 0.22);
      const barW = Math.round(colW * 0.56);
      const y = 104 - barH;
      const dayLbl = String(d.date || '').slice(5);
      const prob = d.rainProbPct != null ? ` (${d.rainProbPct}%)` : '';
      return `
        <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="4" fill="#0ea5e9" opacity="0.88" />
        <text x="${x + barW / 2}" y="${y - 4}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#0369a1">${rain.toFixed(1)}mm${prob}</text>
        <text x="${x + barW / 2}" y="123" text-anchor="middle" font-size="10" fill="#475569">${dayLbl}</text>
        <text x="${x + barW / 2}" y="139" text-anchor="middle" font-size="10" font-weight="700" fill="#15803d">${d.tempMaxC ?? '-'}° / ${d.tempMinC ?? '-'}°</text>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${w} ${h}" class="chart-bars-svg" role="img" aria-label="7-Day Rainfall and Temperature Forecast">${bars}</svg>`;
  }

  function renderMandiChartSvg(records) {
    if (!Array.isArray(records) || !records.length) return '';
    const valid = records.filter((r) => Number(r.modalPrice) > 0);
    if (!valid.length) return '';
    const sorted = valid.slice().sort((a, b) => Number(b.modalPrice) - Number(a.modalPrice)).slice(0, 8);
    const maxP = Math.max(100, ...sorted.map((r) => Number(r.modalPrice || 0)));
    const w = 660;
    const h = 165;
    const colW = w / sorted.length;

    const bars = sorted.map((r, i) => {
      const val = Number(r.modalPrice || 0);
      const barH = Math.max(8, Math.round((val / maxP) * 95));
      const x = Math.round(i * colW + colW * 0.18);
      const bw = Math.round(colW * 0.64);
      const y = 115 - barH;
      const lbl = (r.market || r.commodity || '').slice(0, 10);
      return `
        <rect x="${x}" y="${y}" width="${bw}" height="${barH}" rx="5" fill="#057A55" />
        <text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle" font-size="10" font-weight="700" fill="#057A55">₹${val.toLocaleString('en-IN')}</text>
        <text x="${x + bw / 2}" y="134" text-anchor="middle" font-size="9" fill="#334155">${global.escapeHtml(lbl)}</text>
        <text x="${x + bw / 2}" y="148" text-anchor="middle" font-size="8" fill="#64748b">${global.escapeHtml((r.commodity || '').slice(0, 12))}</text>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${w} ${h}" class="chart-bars-svg" role="img" aria-label="Top Mandi Modal Price Comparison">${bars}</svg>`;
  }

  // ==========================================================
  // STANDALONE VIEW 1: VILLAGE WEATHER & RAINFALL FORECAST
  // ==========================================================
  function renderStatusBadgeHtml(state, label) {
    if (global.AgroMarketStore?.renderStatusBadge) {
      return global.AgroMarketStore.renderStatusBadge(state, label);
    }
    const clsMap = { fresh: 'status-fresh', cached: 'status-cached', unavailable: 'status-unavailable', reference: 'status-reference' };
    const iconMap = { fresh: '●', cached: '◷', unavailable: '✕', reference: 'ℹ' };
    return `<span class="status-badge ${clsMap[state] || 'status-reference'}" role="status"><span aria-hidden="true">${iconMap[state] || 'ℹ'}</span><span>${global.escapeHtml(label || state)}</span></span>`;
  }

  function renderWeatherSkeleton() {
    return `
      <div class="skeleton-card" aria-busy="true" aria-label="Loading live weather">
        <div class="skeleton-line wide"></div>
        <div class="kpi-grid-4" style="margin-top:0.75rem;">
          <div class="kpi-tile"><span class="skeleton-pill"></span><div class="skeleton-line"></div></div>
          <div class="kpi-tile"><span class="skeleton-pill"></span><div class="skeleton-line"></div></div>
          <div class="kpi-tile"><span class="skeleton-pill"></span><div class="skeleton-line"></div></div>
          <div class="kpi-tile"><span class="skeleton-pill"></span><div class="skeleton-line"></div></div>
        </div>
      </div>
    `;
  }

  function renderMandiSkeleton() {
    return `
      <div class="skeleton-card" aria-busy="true" aria-label="Loading mandi market prices">
        <div class="skeleton-line wide"></div>
        <div class="skeleton-line"></div>
        <div class="kpi-grid-4" style="margin-top:0.75rem;">
          <div class="kpi-tile"><span class="skeleton-pill"></span><div class="skeleton-line"></div></div>
          <div class="kpi-tile"><span class="skeleton-pill"></span><div class="skeleton-line"></div></div>
          <div class="kpi-tile"><span class="skeleton-pill"></span><div class="skeleton-line"></div></div>
          <div class="kpi-tile"><span class="skeleton-pill"></span><div class="skeleton-line"></div></div>
        </div>
      </div>
    `;
  }

  const TG_DISTRICTS = ['Suryapet', 'Nalgonda', 'Warangal', 'Khammam', 'Karimnagar', 'Nizamabad', 'Siddipet', 'Adilabad', 'Mahabubnagar', 'Rangareddy', 'Hyderabad', 'Medak', 'Jagtial'];

  function renderWeatherView(container) {
    if (!container) return;
    const isTe = global.STATE?.lang === 'te';
    const savedLoc = global.AgroMarketStore?.getSavedWeatherLocation?.() || null;
    const wx = currentWeather || safeLSGet(WEATHER_CACHE_KEY);
    const activeName = savedLoc?.name || wx?.location?.name || '';
    const activeMandal = savedLoc?.mandal || '';
    const activeDistrict = savedLoc?.district || wx?.location?.district || '';

    container.innerHTML = `
      <div class="platform-hero">
        <h2>🌦️ ${isTe ? 'గ్రామ స్థాయి వాతావరణం & వర్షపాతం అంచనా' : 'Village Weather & 7-Day Farm Forecast'}</h2>
        <p>${isTe ? 'గ్రామం, మండలం మరియు జిల్లా ఎంచుకొని లైవ్ ఉష్ణోగ్రత, వర్షం శాతం, గాలి వేగం & పిచికారీ సూచనలు చూడండి.' : 'Select your Village, Mandal & District (or allow GPS) for live temperature, rainfall, wind speed & crop spray advisories.'}</p>
      </div>

      <div class="platform-card">
        <div class="form-grid-3">
          <div class="form-group">
            <label for="wx-village-input">${isTe ? 'గ్రామం / పట్టణం పేరు:' : 'Village / Town:'}</label>
            <input type="text" id="wx-village-input" class="form-control" value="${global.escapeHtml(activeName)}" placeholder="${isTe ? 'ఉదా: కోదాడ, సూర్యాపేట' : 'e.g. Kodad, Miryalaguda, Siddipet'}">
          </div>
          <div class="form-group">
            <label for="wx-mandal-input">${isTe ? 'మండలం (ఐచ్ఛికం):' : 'Mandal (Optional):'}</label>
            <input type="text" id="wx-mandal-input" class="form-control" value="${global.escapeHtml(activeMandal)}" placeholder="${isTe ? 'ఉదా: హుజూర్‌నగర్' : 'e.g. Huzurnagar'}">
          </div>
          <div class="form-group">
            <label for="wx-district-select">${isTe ? 'జిల్లా:' : 'District:'}</label>
            <select id="wx-district-select" class="select-control">
              <option value="">${isTe ? 'జిల్లా ఎంచుకోండి...' : 'Select District (Optional)'}</option>
              ${TG_DISTRICTS.map((d) => `<option value="${d}" ${activeDistrict.toLowerCase() === d.toLowerCase() ? 'selected' : ''}>${d}</option>`).join('')}
            </select>
          </div>
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center; margin-top:0.5rem;">
          <button type="button" class="btn-modal-primary" id="btn-wx-search">${isTe ? 'వాతావరణం చూడు & సేవ్ చేయి' : 'Check & Save Location'}</button>
          <button type="button" class="preset-pill" id="btn-wx-gps">📍 ${isTe ? 'నా GPS లొకేషన్ వాడు' : 'Use My GPS'}</button>
          ${QUICK_VILLAGES.map((v) => `<button type="button" class="preset-pill ${activeName.toLowerCase() === v.toLowerCase() ? 'active' : ''}" data-wx-city="${v}">${v}</button>`).join('')}
        </div>
        <div id="wx-results-area" style="margin-top:0.9rem;"></div>
      </div>
    `;

    const paintWeather = (data) => {
      if (typeof document === 'undefined' || !document) return;
      const area = document.getElementById('wx-results-area');
      if (!area) return;
      if (!data) {
        area.innerHTML = `
          <div class="empty-state-box">
            <div class="empty-state-title">${isTe ? 'మీ గ్రామం లేదా జిల్లాను ఎంచుకోండి' : 'Select Your Village or District'}</div>
            <p class="empty-state-desc">${isTe ? 'పైన గ్రామం పేరు టైప్ చేయండి, లేదా పట్టణాన్ని ఎంచుకోండి, లేదా GPS అనుమతి ఇవ్వండి. మీ ఎంపిక హోమ్ కార్డ్ కోసం సేవ్ చేయబడుతుంది.' : 'Enter your village/mandal above, pick a town, or allow GPS location. Your chosen location stays saved for your Home weather card.'}</p>
          </div>
        `;
        return;
      }
      if (!data.ok) {
        area.innerHTML = `
          <div class="source-badge-strip">
            <span><strong>${isTe ? 'మూలం:' : 'Source:'}</strong> ${global.escapeHtml(data.source || 'Open-Meteo Weather')}</span>
            ${renderStatusBadgeHtml('unavailable', isTe ? 'అందుబాటులో లేదు' : 'Unavailable')}
          </div>
          <div class="weather-advisory-box" style="border-color:var(--danger-border); background:var(--danger-bg); color:var(--danger-fg);">
            <div>⚠️ ${global.escapeHtml(data.error || (isTe ? 'వాతావరణ సేవ ప్రస్తుతం అందుబాటులో లేదు.' : 'Weather service unavailable.'))}</div>
            <div style="margin-top:0.5rem;">
              <button type="button" class="btn-export-pill" id="btn-wx-retry">🔄 ${isTe ? 'మళ్ళీ ప్రయత్నించండి' : 'Retry'}</button>
            </div>
          </div>
        `;
        document.getElementById('btn-wx-retry')?.addEventListener('click', () => {
          const val = document.getElementById('wx-village-input')?.value?.trim() || activeDistrict || 'Suryapet';
          runSearch(val);
        });
        return;
      }

      const loc = data.location || {};
      const cur = data.current || {};
      const cond = decodeWeatherCode(cur.weatherCode, isTe);
      const obsRaw = data.observedAt || data.lastUpdated;
      const updated = obsRaw ? new Date(obsRaw).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST' : (isTe ? 'సమయం లేదు' : 'Timestamp N/A');
      const statusState = data.status === 'live' ? 'fresh' : 'cached';
      const statusTxt = statusState === 'fresh'
        ? (isTe ? 'తాజా పరిశీలన' : 'Fresh Observation')
        : (data.isStale ? (isTe ? 'పాత క్యాష్ డేటా' : 'Delayed Cached Data') : (isTe ? 'క్యాష్ డేటా' : 'Cached'));

      const todayD = (data.daily && data.daily[0]) || {};
      const advList = buildWeatherAdvisories(
        Number(todayD.rainMm ?? cur.rainMm ?? 0),
        Number(todayD.rainProbPct ?? 0),
        Math.max(Number(cur.windKmh || 0), Number(todayD.windMaxKmh || 0)),
        Number(todayD.tempMaxC ?? cur.tempC ?? 0),
        Number(cur.humidityPct || 0),
        isTe
      );

      area.innerHTML = `
        <div class="source-badge-strip">
          <span><strong>${isTe ? 'మూలం (Source):' : 'Source:'}</strong> ${global.escapeHtml(data.source)} • <strong>${isTe ? 'పరిశీలన సమయం:' : 'Observed:'}</strong> ${global.escapeHtml(updated)}</span>
          ${renderStatusBadgeHtml(statusState, statusTxt)}
        </div>

        <h4 style="margin:0 0 0.65rem; display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
          <span>📍 ${global.escapeHtml(loc.name || '')}${loc.mandal ? ', ' + global.escapeHtml(loc.mandal) : ''}${loc.district ? ', ' + global.escapeHtml(loc.district) : ''}${loc.state ? ' (' + global.escapeHtml(loc.state) + ')' : ''}</span>
          ${renderStatusBadgeHtml('reference', `${cond.icon} ${cond.label}`)}
        </h4>

        <div class="kpi-grid-4">
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'ఉష్ణోగ్రత' : 'Temperature'}</div>
            <div class="kpi-tile-val">🌡️ ${cur.tempC ?? '--'} °C</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${cur.feelsLikeC != null ? (isTe ? `అనుభూతి: ${cur.feelsLikeC}°C` : `Feels like ${cur.feelsLikeC}°C`) : `High ${todayD.tempMaxC ?? '--'}° / Low ${todayD.tempMinC ?? '--'}°`}</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'వర్షపాతం' : 'Rain & Chance'}</div>
            <div class="kpi-tile-val">🌧️ ${cur.rainMm ?? 0} mm</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${isTe ? `అవకాశం: ${todayD.rainProbPct ?? 0}%` : `Today Prob: ${todayD.rainProbPct ?? 0}%`}</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'గాలి వేగం' : 'Wind Speed'}</div>
            <div class="kpi-tile-val">💨 ${cur.windKmh ?? '--'} km/h</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${Number(cur.windKmh || 0) >= 20 ? (isTe ? 'పిచికారీ జాగ్రత్త' : 'High Spray Drift') : (isTe ? 'పిచికారీకి అనుకూలం' : 'Calm for Spraying')}</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'తేమ (Humidity)' : 'Humidity'}</div>
            <div class="kpi-tile-val">💧 ${cur.humidityPct ?? '--'}%</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${Number(cur.humidityPct || 0) >= 80 ? (isTe ? 'ఫంగస్ రిస్క్ ఎక్కువ' : 'High Fungal Alert') : (isTe ? 'సాధారణ తేమ' : 'Normal Moisture')}</div>
          </div>
        </div>

        <div class="weather-advisory-box">
          <strong>🌾 ${isTe ? 'వ్యవసాయ వాతావరణ సూచన:' : 'Farmer Field & Spray Advisory:'}</strong>
          <ul style="margin:0.4rem 0 0 1.2rem;">
            ${advList.map((a) => `<li>${global.escapeHtml(a)}</li>`).join('')}
          </ul>
        </div>

        <h4 style="margin:0.85rem 0 0.45rem;">📅 ${isTe ? '7-రోజుల వర్షపాతం & ఉష్ణోగ్రత చార్ట్' : '7-Day Rainfall & Temperature Forecast'}</h4>
        ${renderWeatherChartSvg(data.daily)}

        <div class="data-table-wrap" style="margin-top:0.75rem;">
          <table class="agro-table">
            <thead>
              <tr>
                <th>${isTe ? 'తేదీ' : 'Date'}</th>
                <th>${isTe ? 'స్థితి' : 'Condition'}</th>
                <th>${isTe ? 'గరిష్ట / కనిష్ట °C' : 'Max / Min Temp'}</th>
                <th>${isTe ? 'వర్షం (mm / %)' : 'Rainfall & Prob'}</th>
                <th>${isTe ? 'గాలి గరిష్ట వేగం' : 'Max Wind'}</th>
              </tr>
            </thead>
            <tbody>
              ${(data.daily || []).map((d) => {
                const dc = decodeWeatherCode(d.weatherCode, isTe);
                return `
                  <tr>
                    <td><strong>${global.escapeHtml(d.date)}</strong></td>
                    <td>${dc.icon} ${global.escapeHtml(dc.label)}</td>
                    <td>${d.tempMaxC ?? '--'}°C / ${d.tempMinC ?? '--'}°C</td>
                    <td>${Number(d.rainMm || 0).toFixed(1)} mm (${d.rainProbPct ?? 0}%)</td>
                    <td>${d.windMaxKmh ?? '--'} km/h</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <div class="result-export-bar">
          <button type="button" class="btn-export-pill" id="btn-wx-pdf">📄 PDF</button>
          <button type="button" class="btn-export-pill" id="btn-wx-xls">📊 Excel</button>
          <button type="button" class="btn-export-pill" id="btn-wx-wa">💬 WhatsApp</button>
        </div>
      `;

      document.getElementById('btn-wx-pdf').onclick = () => {
        const rows = (data.daily || []).map((d) => [d.date, `Max ${d.tempMaxC}C / Min ${d.tempMinC}C | Rain ${d.rainMm}mm (${d.rainProbPct ?? 0}%)`]);
        const blob = global.AgroExports.buildPdfBlob(`Village Weather: ${loc.name}`, `Source: ${data.source} | Observed: ${updated}`, [
          { heading: 'Current Conditions', rows: [['Condition', cond.label], ['Temperature', `${cur.tempC} C`], ['Humidity', `${cur.humidityPct}%`], ['Wind', `${cur.windKmh} km/h`], ['Rain', `${cur.rainMm} mm`]] },
          { heading: '7-Day Forecast', rows }
        ]);
        global.AgroExports.triggerDownload(blob, `weather_${(loc.name || 'village').toLowerCase()}.pdf`);
      };
      document.getElementById('btn-wx-xls').onclick = () => {
        const rows = (data.daily || []).map((d) => [d.date, d.tempMaxC, d.tempMinC, d.rainMm, d.rainProbPct ?? '', d.windMaxKmh ?? '']);
        const blob = global.AgroExports.buildExcelBlob('Weather', ['Date', 'MaxC', 'MinC', 'RainMm', 'RainProbPct', 'WindKmh'], rows);
        global.AgroExports.triggerDownload(blob, `weather_${(loc.name || 'village').toLowerCase()}.xls`);
      };
      document.getElementById('btn-wx-wa').onclick = () => {
        global.AgroLegacy?.shareWhatsApp(`🌦️ AgroCalc Village Weather (${loc.name}):\n${cond.icon} ${cond.label} | Temp: ${cur.tempC}°C | Humidity: ${cur.humidityPct}% | Wind: ${cur.windKmh}km/h\nObserved: ${updated}\nAdvisory: ${advList[0] || ''}\nSource: ${data.source}`);
      };
    };

    const runSearch = async (qOrCoords, meta) => {
      if (typeof document === 'undefined' || !document) return;
      const area = document.getElementById('wx-results-area');
      if (area) area.innerHTML = renderWeatherSkeleton();
      const data = await fetchVillageWeather(qOrCoords);
      if (data?.ok && data?.location) {
        const locPayload = {
          name: data.location.name || meta?.village || '',
          mandal: meta?.mandal || '',
          district: meta?.district || data.location.district || '',
          state: data.location.state || 'India',
          lat: data.location.lat,
          lon: data.location.lon,
          mode: typeof qOrCoords === 'object' ? 'gps' : 'manual'
        };
        data.location.mandal = locPayload.mandal;
        if (locPayload.district) data.location.district = locPayload.district;
        global.AgroMarketStore?.setSavedWeatherLocation?.(locPayload);
      }
      paintWeather(data);
    };

    const wxInput = document.getElementById('wx-village-input');
    const mandalInput = document.getElementById('wx-mandal-input');
    const distSelect = document.getElementById('wx-district-select');

    document.getElementById('btn-wx-search').onclick = () => {
      const village = wxInput?.value.trim() || '';
      const mandal = mandalInput?.value.trim() || '';
      const district = distSelect?.value.trim() || '';
      const q = village || mandal || district;
      if (!q) {
        global.AgroLegacy?.showToast(isTe ? 'గ్రామం, మండలం లేదా జిల్లా నమోదు చేయండి.' : 'Please enter a village, mandal or select a district.');
        return;
      }
      runSearch(q, { village: village || q, mandal, district });
    };

    wxInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('btn-wx-search')?.click();
      }
    });

    container.querySelectorAll('[data-wx-city]').forEach((b) => {
      b.onclick = () => {
        const city = b.getAttribute('data-wx-city');
        if (wxInput) wxInput.value = city;
        if (distSelect) distSelect.value = TG_DISTRICTS.includes(city) ? city : '';
        runSearch(city, { village: city, mandal: mandalInput?.value.trim() || '', district: distSelect?.value || '' });
      };
    });

    document.getElementById('btn-wx-gps').onclick = () => {
      if (!navigator.geolocation) {
        global.AgroLegacy?.showToast(isTe ? 'మీ పరికరంలో GPS అందుబాటులో లేదు. గ్రామం పేరు ఎంచుకోండి.' : 'Geolocation not supported. Select your village manually above.');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => runSearch({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'My Village (GPS)' }, { mode: 'gps' }),
        () => global.AgroLegacy?.showToast(isTe ? 'లొకేషన్ అనుమతి నిరాకరించబడింది — పైన మీ గ్రామం/జిల్లాను ఎంచుకోండి.' : 'Location permission denied — please type or select your village manually above.')
      );
    };

    if (wx && savedLoc) {
      paintWeather(wx);
      if (wx.status === 'cached' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        runSearch(savedLoc.lat && savedLoc.lon ? { lat: savedLoc.lat, lon: savedLoc.lon, label: savedLoc.name } : savedLoc.name, savedLoc);
      }
    } else if (savedLoc) {
      runSearch(savedLoc.name, savedLoc);
    } else {
      paintWeather(null);
    }
  }

  // ==========================================================
  // STANDALONE VIEW 2: TELANGANA & INDIA MANDI MARKET PRICES
  // ==========================================================
  function renderMandiView(container) {
    if (!container) return;
    const isTe = global.STATE?.lang === 'te';

    container.innerHTML = `
      <div class="platform-hero">
        <h2>🌾 ${isTe ? 'తెలంగాణ & భారత మండి (మార్కెట్ యార్డ్) ధరలు' : 'Telangana & India Mandi Market Prices'}</h2>
        <p>${isTe ? 'మార్కెట్ యార్డ్ లైవ్ ధరలు (కనిష్ట, మోడల్, గరిష్ట ₹/క్వింటాల్), ప్రభుత్వ MSP సూచన ధరలు మరియు నికర లాభం పోలిక.' : 'Yard arrival prices (Min, Modal, Max ₹/Quintal), separate Official MSP Reference table, and nearby market Net Return comparison.'}</p>
      </div>

      <div class="platform-card">
        <div class="form-grid-3">
          <div class="form-group">
            <label for="md-state">${isTe ? 'రాష్ట్రం (State)' : 'State'}</label>
            <select id="md-state" class="select-control">
              ${STATES.map((s) => `<option value="${s}" ${s === (lastMandiFilters.state || 'Telangana') ? 'selected' : ''}>${s === 'ALL' ? 'All India' : s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="md-district">${isTe ? 'మార్కెట్ / జిల్లా (ఉదా: వరంగల్, ఖమ్మం)' : 'Market Yard / District (Optional)'}</label>
            <input type="text" id="md-district" class="form-control" value="${global.escapeHtml(lastMandiFilters.district || '')}" placeholder="e.g. Warangal, Khammam, Suryapet, Adilabad">
          </div>
          <div class="form-group">
            <label for="md-commodity">${isTe ? 'పంట పేరు (Commodity)' : 'Commodity (Optional)'}</label>
            <input type="text" id="md-commodity" class="form-control" value="${global.escapeHtml(lastMandiFilters.commodity || '')}" placeholder="e.g. Paddy, Cotton, Chilli, Maize">
          </div>
        </div>
        <div class="preset-row" style="margin-bottom:0.75rem; display:flex; flex-wrap:wrap; gap:0.4rem;">
          <button type="button" class="preset-pill" data-md-crop="">${isTe ? 'అన్ని పంటలు' : 'All Crops'}</button>
          <button type="button" class="preset-pill" data-md-crop="Cotton">${isTe ? 'పత్తి (Cotton)' : 'Cotton'}</button>
          <button type="button" class="preset-pill" data-md-crop="Paddy">${isTe ? 'వరి (Paddy)' : 'Paddy'}</button>
          <button type="button" class="preset-pill" data-md-crop="Chilli">${isTe ? 'మిర్చి (Chilli)' : 'Chilli / Mirchi'}</button>
          <button type="button" class="preset-pill" data-md-crop="Maize">${isTe ? 'మొక్కజొన్న (Maize)' : 'Maize'}</button>
          <button type="button" class="preset-pill" data-md-crop="Red Gram">${isTe ? 'కందులు (Red Gram)' : 'Red Gram / Tur'}</button>
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn-modal-primary" id="btn-md-fetch">🔄 ${isTe ? 'లైవ్ మండి ధరలు తీసుకురా' : 'Fetch Live Mandi Prices'}</button>
          <button type="button" class="btn-export-pill" id="btn-md-toggle-msp">📋 ${isTe ? 'MSP సూచన ధరలు చూడు' : 'View MSP Reference'}</button>
          <button type="button" class="btn-export-pill" data-md-open-tool="tool-cotton">${isTe ? 'పత్తి కాటా' : 'Cotton Kaata Slip'}</button>
          <button type="button" class="btn-export-pill" data-md-open-tool="tool-paddy">${isTe ? 'వరి MSP' : 'Paddy MSP & Yield'}</button>
          <button type="button" class="btn-export-pill" data-md-open-tool="tool-mirchi">${isTe ? 'మిర్చి కాటా' : 'Mirchi Kaata'}</button>
        </div>
        <div id="md-results-area" style="margin-top:0.9rem;"></div>
        <div id="md-alerts-panel" style="margin-top:1rem;"></div>
        <div id="md-msp-panel" style="display:none; margin-top:1rem;"></div>
        <div id="md-compare-panel" style="margin-top:1.1rem;"></div>
      </div>
    `;

    const buildMspReferenceRows = (commodityQuery) => {
      const msp = (global.AGRO_RATES_CONFIG && global.AGRO_RATES_CONFIG.msp) || {
        paddyCommon: 2441,
        paddyGradeA: 2461,
        tgPaddyFineBonus: 500,
        cottonLongStaple: 8667,
        turRedGram: 8450,
        maize: 2410,
        soybean: 5708
      };
      const all = [
        { commodity: 'Cotton (Kapas)', variety: 'Long Staple (CCI MSP)', minPrice: msp.cottonLongStaple, modalPrice: msp.cottonLongStaple, maxPrice: msp.cottonLongStaple + 250, market: 'Telangana CCI Centres (Official MSP)', tool: 'tool-cotton' },
        { commodity: 'Paddy (Common)', variety: 'FAQ Grade (MSP)', minPrice: msp.paddyCommon, modalPrice: msp.paddyCommon, maxPrice: msp.paddyCommon, market: 'IKP / PACS Centres (Official MSP)', tool: 'tool-paddy' },
        { commodity: 'Paddy (Grade-A / Fine)', variety: `MSP + ₹${msp.tgPaddyFineBonus} TG Bonus`, minPrice: msp.paddyGradeA, modalPrice: msp.paddyGradeA + msp.tgPaddyFineBonus, maxPrice: msp.paddyGradeA + msp.tgPaddyFineBonus, market: 'Telangana Civil Supplies (Official MSP)', tool: 'tool-paddy' },
        { commodity: 'Maize', variety: 'FAQ Grade (MSP)', minPrice: msp.maize, modalPrice: msp.maize, maxPrice: msp.maize + 120, market: 'Nizamabad / Karimnagar (Official MSP)', tool: 'tool-kata' },
        { commodity: 'Red Gram (Tur)', variety: 'FAQ Grade (MSP)', minPrice: msp.turRedGram, modalPrice: msp.turRedGram, maxPrice: msp.turRedGram + 300, market: 'Tandur / Zaheerabad (Official MSP)', tool: 'tool-kata' },
        { commodity: 'Soybean', variety: 'Yellow (MSP)', minPrice: msp.soybean, modalPrice: msp.soybean, maxPrice: msp.soybean + 150, market: 'Adilabad / Nizamabad (Official MSP)', tool: 'tool-kata' }
      ];
      const q = (commodityQuery || '').toLowerCase().trim();
      return q ? all.filter((r) => `${r.commodity} ${r.variety}`.toLowerCase().includes(q)) : all;
    };

    const renderMspReferenceTable = (commQ) => {
      const mspPanel = document.getElementById('md-msp-panel');
      if (!mspPanel) return;
      const mspRows = buildMspReferenceRows(commQ);
      const list = mspRows.length ? mspRows : buildMspReferenceRows('');
      const asOf = global.AGRO_RATES_CONFIG?.msp?.asOf || '2026-10-01';
      mspPanel.innerHTML = `
        <div class="source-badge-strip" style="background:var(--info-bg); border-color:var(--info-border);">
          <span><strong>${isTe ? 'ప్రభుత్వ MSP సూచన ధరలు:' : 'Official CACP / Telangana MSP Reference:'}</strong> ${isTe ? 'ఇవి లైవ్ మండి యార్డ్ ధరలు కావు — ప్రభుత్వ కనీస మద్దతు ధరలు మాత్రమే.' : 'Not live yard market quotes — official minimum support price benchmarks.'} (${global.escapeHtml(asOf)})</span>
          ${renderStatusBadgeHtml('reference', isTe ? 'సూచన ధరలు (MSP)' : 'MSP Reference')}
        </div>
        <div class="data-table-wrap">
          <table class="agro-table">
            <thead>
              <tr>
                <th>${isTe ? 'పంట & రకం' : 'Commodity & Grade'}</th>
                <th>${isTe ? 'సూచన సంస్థ' : 'Reference Agency'}</th>
                <th>MSP (₹/Qtl)</th>
                <th>${isTe ? 'బోనస్ / రేంజ్ (₹/Qtl)' : 'With Bonus (₹/Qtl)'}</th>
                <th>${isTe ? 'లెక్క' : 'Calculator'}</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((r) => `
                <tr>
                  <td><strong>${global.escapeHtml(r.commodity)}</strong><br><small>${global.escapeHtml(r.variety)}</small></td>
                  <td>${global.escapeHtml(r.market)}</td>
                  <td>₹${Number(r.minPrice).toLocaleString('en-IN')}</td>
                  <td><strong style="color:var(--info-fg);">₹${Number(r.modalPrice).toLocaleString('en-IN')}</strong></td>
                  <td><button type="button" class="btn-export-pill" data-md-open-tool="${r.tool}">${isTe ? 'లెక్కించు' : 'Calculate'}</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      mspPanel.querySelectorAll('[data-md-open-tool]').forEach((btn) => {
        btn.onclick = () => global.openTool?.(btn.getAttribute('data-md-open-tool'));
      });
    };

    const renderMandiComparator = (liveRecords) => {
      const box = document.getElementById('md-compare-panel');
      if (!box) return;
      const defaults = (Array.isArray(liveRecords) && liveRecords.length >= 2)
        ? liveRecords.slice(0, 3).map((r, i) => ({
            market: `${r.market} (${r.commodity})`,
            price: Number(r.modalPrice || 2320),
            transport: i === 0 ? 450 : i === 1 ? 950 : 1400,
            loading: 25,
            commPct: 2
          }))
        : [
            { market: 'Local Village / IKP', price: 2320, transport: 200, loading: 20, commPct: 0 },
            { market: 'Suryapet Agri Market', price: 2450, transport: 800, loading: 25, commPct: 2 },
            { market: 'Warangal Enumamula', price: 2520, transport: 1650, loading: 30, commPct: 2 }
          ];

      box.innerHTML = `
        <div style="border-top:1px solid var(--card-border); padding-top:1rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:0.75rem;">
            <div>
              <h3 style="font-size:1rem;">⚖️ ${isTe ? 'సమీప మండి నికర ఆదాయం పోలిక (Net Return Comparator)' : 'Nearby Mandi Net Return Comparison'}</h3>
              <p style="font-size:0.82rem; color:var(--muted);">${isTe ? 'రవాణా ఖర్చు, హమాలీ & కమిషన్ తీసివేసి ఏ మార్కెట్‌లో ఎక్కువ నికర లాభం వస్తుందో పోల్చండి.' : 'Compare transport cost, loading/unloading & market commission to find your highest net return.'}</p>
            </div>
            <div class="form-group" style="margin:0; min-width:150px;">
              <label for="cmp-md-qty" style="font-size:0.78rem;">${isTe ? 'మొత్తం దిగుబడి (క్వింటాళ్లు)' : 'Total Quantity (Quintals)'}</label>
              <input type="number" id="cmp-md-qty" class="form-control" value="25" min="0.5" step="0.5">
            </div>
          </div>
          <div class="form-grid-3" id="cmp-md-inputs">
            ${defaults.map((d, idx) => `
              <div class="kpi-tile" style="display:flex; flex-direction:column; gap:6px;">
                <strong style="font-size:0.84rem;">${isTe ? `మార్కెట్ ${idx + 1}` : `Market Option ${idx + 1}`}</strong>
                <input type="text" class="form-control cmp-m-name" data-idx="${idx}" value="${global.escapeHtml(d.market)}" aria-label="Market name ${idx + 1}">
                <label style="font-size:0.74rem;">${isTe ? 'ధర (₹/Qtl)' : 'Price (₹/Qtl)'}</label>
                <input type="number" class="form-control cmp-m-price" data-idx="${idx}" value="${d.price}" min="0">
                <label style="font-size:0.74rem;">${isTe ? 'మొత్తం రవాణా (₹)' : 'Total Transport (₹)'}</label>
                <input type="number" class="form-control cmp-m-trans" data-idx="${idx}" value="${d.transport}" min="0">
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                  <div>
                    <label style="font-size:0.7rem;">${isTe ? 'హమాలీ/Qtl (₹)' : 'Load ₹/Qtl'}</label>
                    <input type="number" class="form-control cmp-m-load" data-idx="${idx}" value="${d.loading}" min="0">
                  </div>
                  <div>
                    <label style="font-size:0.7rem;">${isTe ? 'కమిషన్ (%)' : 'Comm %'}</label>
                    <input type="number" class="form-control cmp-m-comm" data-idx="${idx}" value="${d.commPct}" min="0" max="20" step="0.25">
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
          <div id="cmp-md-output" style="margin-top:0.85rem;"></div>
        </div>
      `;

      const computeComparison = () => {
        const qty = Math.max(0.1, parseFloat(document.getElementById('cmp-md-qty')?.value) || 0);
        const rows = [0, 1, 2].map((idx) => {
          const name = box.querySelector(`.cmp-m-name[data-idx="${idx}"]`)?.value?.trim() || `Market ${idx + 1}`;
          const price = Math.max(0, parseFloat(box.querySelector(`.cmp-m-price[data-idx="${idx}"]`)?.value) || 0);
          const trans = Math.max(0, parseFloat(box.querySelector(`.cmp-m-trans[data-idx="${idx}"]`)?.value) || 0);
          const loadPerQ = Math.max(0, parseFloat(box.querySelector(`.cmp-m-load[data-idx="${idx}"]`)?.value) || 0);
          const commPct = Math.max(0, parseFloat(box.querySelector(`.cmp-m-comm[data-idx="${idx}"]`)?.value) || 0);
          const gross = qty * price;
          const loadCost = qty * loadPerQ;
          const commCost = gross * (commPct / 100);
          const totalDed = trans + loadCost + commCost;
          const net = gross - totalDed;
          return { name, price, gross, trans, loadCost, commCost, totalDed, net, netPerQtl: net / qty };
        });
        const best = rows.slice().sort((a, b) => b.net - a.net)[0];
        const outEl = document.getElementById('cmp-md-output');
        if (!outEl) return;
        outEl.innerHTML = `
          <div class="res-hero-box" style="margin-bottom:0.65rem;">
            <div class="res-hero-main">🏆 ${global.escapeHtml(best.name)}: ₹${Math.round(best.net).toLocaleString('en-IN')}</div>
            <div class="res-hero-sub">${isTe ? `అత్యధిక నికర ఆదాయం (${qty} Qtl • నికర ధర ₹${Math.round(best.netPerQtl).toLocaleString('en-IN')}/Qtl)` : `Highest Estimated Net Return (${qty} Qtl • Net Realization ₹${Math.round(best.netPerQtl).toLocaleString('en-IN')}/Qtl)`}</div>
          </div>
          <div class="data-table-wrap">
            <table class="agro-table">
              <thead>
                <tr>
                  <th>${isTe ? 'మార్కెట్' : 'Market'}</th>
                  <th>${isTe ? 'స్థూల విలువ' : 'Gross Value'}</th>
                  <th>${isTe ? 'ఖర్చులు (రవాణా+హమాలీ+కమిషన్)' : 'Total Costs'}</th>
                  <th>${isTe ? 'నికర ఆదాయం' : 'Net Return'}</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map((r) => `
                  <tr ${r.name === best.name ? 'style="background:var(--success-bg); font-weight:700;"' : ''}>
                    <td>${global.escapeHtml(r.name)} ${r.name === best.name ? renderStatusBadgeHtml('fresh', isTe ? 'ఉత్తమ ఎంపిక' : 'Best Return') : ''}</td>
                    <td>₹${Math.round(r.gross).toLocaleString('en-IN')}</td>
                    <td>-₹${Math.round(r.totalDed).toLocaleString('en-IN')}</td>
                    <td style="color:var(--primary);">₹${Math.round(r.net).toLocaleString('en-IN')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
      };

      box.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', computeComparison));
      computeComparison();
    };

    const paintMandi = (data) => {
      if (typeof document === 'undefined' || !document) return;
      const area = document.getElementById('md-results-area');
      const mspPanel = document.getElementById('md-msp-panel');
      if (!area || !data) return;

      const updated = data.lastUpdated
        ? new Date(data.lastUpdated).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST'
        : (isTe ? 'సమయం లేదు' : 'Timestamp N/A');
      const selState = document.getElementById('md-state')?.value || 'Telangana';
      const distQ = document.getElementById('md-district')?.value.trim() || '';
      const commQ = document.getElementById('md-commodity')?.value.trim() || '';

      renderMspReferenceTable(commQ);
      renderMandiComparator(data.records || []);

      if (!data.ok || !Array.isArray(data.records) || data.records.length === 0) {
        const badgeState = data.status === 'unavailable' || data.status === 'unconfigured' ? 'unavailable' : 'reference';
        const badgeLabel = !data.ok
          ? (isTe ? 'లైవ్ ఫీడ్ అందుబాటులో లేదు' : 'Live Feed Unavailable')
          : (isTe ? 'సరిపోయే లాట్లు లేవు' : 'No Matching Live Lots');
        const safeUserMsg = !data.ok
          ? (isTe
            ? `${selState} కోసం లైవ్ మార్కెట్ యార్డ్ ఫీడ్ ప్రస్తుతం అందుబాటులో లేదు. మీరు మళ్ళీ ప్రయత్నించవచ్చు లేదా క్రింద ప్రభుత్వ MSP సూచన ధరలను చూడవచ్చు.`
            : `Live yard arrival feed for ${selState} is temporarily unavailable right now. Retry below or view official CACP MSP reference rates.`)
          : (isTe
            ? `ఎంచుకున్న ఫిల్టర్ (${selState}${distQ ? ' • ' + distQ : ''}${commQ ? ' • ' + commQ : ''}) కి ఇటీవలి లాట్లు లేవు (మార్కెట్ సెలవు కావచ్చు).`
            : `No live lots matched (${selState}${distQ ? ' • ' + distQ : ''}${commQ ? ' • ' + commQ : ''}) on recent trading days.`);

        area.innerHTML = `
          <div class="source-badge-strip">
            <span><strong>${isTe ? 'మూలం:' : 'Source:'}</strong> ${global.escapeHtml(data.source || 'Agricultural Marketing Dept / Agmarknet')}</span>
            ${renderStatusBadgeHtml(badgeState, badgeLabel)}
          </div>
          <div class="weather-advisory-box" style="margin-bottom:0.75rem;">
            <div>ℹ️ ${global.escapeHtml(safeUserMsg)}</div>
            <div style="margin-top:0.55rem; display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button type="button" class="btn-export-pill" id="btn-md-retry">🔄 ${isTe ? 'మళ్ళీ ప్రయత్నించండి' : 'Retry Live Feed'}</button>
              <button type="button" class="btn-export-pill" id="btn-md-show-msp">📋 ${isTe ? 'MSP సూచన ధరలు చూడు' : 'View MSP Reference'}</button>
              ${selState !== 'Telangana' ? `<button type="button" class="btn-export-pill" id="btn-md-reset-tg">${isTe ? 'తెలంగాణ మార్కెట్లు చూడండి' : 'Switch to Telangana Yards'}</button>` : ''}
            </div>
          </div>
        `;
        if (mspPanel) mspPanel.style.display = 'block';
        document.getElementById('btn-md-retry')?.addEventListener('click', runFetch);
        document.getElementById('btn-md-show-msp')?.addEventListener('click', () => {
          if (mspPanel) {
            mspPanel.style.display = 'block';
            mspPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        });
        document.getElementById('btn-md-reset-tg')?.addEventListener('click', () => {
          document.getElementById('md-state').value = 'Telangana';
          document.getElementById('md-district').value = '';
          document.getElementById('md-commodity').value = '';
          runFetch();
        });
        return;
      }

      const validRates = data.records.filter((r) => Number(r.modalPrice) > 0);
      const topRec = validRates.slice().sort((a, b) => Number(b.modalPrice) - Number(a.modalPrice))[0];
      const avgModal = validRates.length
        ? Math.round(validRates.reduce((s, r) => s + Number(r.modalPrice), 0) / validRates.length)
        : 0;
      const arrDate = data.arrivalDate || data.records[0]?.arrivalDate || 'Latest';
      const uniqueMarkets = new Set(data.records.map((r) => r.market)).size;
      const liveState = data.status === 'live' ? 'fresh' : 'cached';
      const isStaleMandi = liveState === 'cached' && (data.isStale || isStaleIso(data.lastUpdated, 24));
      const badgeLbl = data.status === 'live'
        ? (isTe ? 'లైవ్ మార్కెట్' : 'Fresh Market Data')
        : isStaleMandi
          ? (isTe ? 'పాత క్యాష్ డేటా' : 'Stale Cached Data')
          : (isTe ? 'క్యాష్ డేటా' : 'Cached Data');
      const alertHits = evaluatePriceAlerts(data.records);
      const trendSeries = getMandiTrendSeries(commQ || data.records[0]?.commodity, distQ || data.records[0]?.market);

      area.innerHTML = `
        <div class="source-badge-strip">
          <span><strong>${isTe ? 'మూలం:' : 'Source:'}</strong> ${global.escapeHtml(data.source)} ${data.sourceUrl ? `(<a href="${global.escapeHtml(data.sourceUrl)}" target="_blank" rel="noopener noreferrer">Official Portal</a>)` : ''} • <strong>${isTe ? 'మార్కెట్ తేదీ:' : 'Arrival Date:'}</strong> ${global.escapeHtml(arrDate)} • <strong>${isTe ? 'నవీకరణ:' : 'Updated:'}</strong> ${global.escapeHtml(updated)}</span>
          ${renderStatusBadgeHtml(liveState, badgeLbl)}
        </div>

        ${alertHits.length ? `
          <div class="weather-advisory-box" style="border-color:var(--success-border); background:var(--success-bg); color:var(--success-fg); margin-bottom:0.85rem;">
            🔔 <strong>${isTe ? 'మీ ధర అలర్ట్ అందుకుంది!' : 'Price Alert Target Reached!'}</strong>
            ${alertHits.map((h) => `<div>• <strong>${global.escapeHtml(h.match.commodity)}</strong> at <strong>${global.escapeHtml(h.match.market)}</strong>: ₹${Number(h.match.modalPrice).toLocaleString('en-IN')}/Qtl (Target ≥ ₹${Number(h.alert.targetPrice).toLocaleString('en-IN')})</div>`).join('')}
          </div>
        ` : ''}

        <div class="kpi-grid-4" style="margin-bottom:0.85rem;">
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'మార్కెట్లు / లాట్లు' : 'Yards & Lots'}</div>
            <div class="kpi-tile-val">${uniqueMarkets} / ${data.records.length}</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'గరిష్ట మోడల్ ధర' : 'Top Modal Price'}</div>
            <div class="kpi-tile-val" style="color:var(--primary);">${topRec ? `₹${Number(topRec.modalPrice).toLocaleString('en-IN')}` : '--'}</div>
            <div style="font-size:0.74rem; color:var(--text-muted);">${topRec ? global.escapeHtml(`${topRec.market} (${topRec.commodity})`) : ''}</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'సగటు మోడల్ ధర' : 'Avg Modal Rate'}</div>
            <div class="kpi-tile-val">₹${avgModal.toLocaleString('en-IN')} / Qtl</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'రాక తేదీ' : 'Latest Yard Date'}</div>
            <div class="kpi-tile-val">${global.escapeHtml(arrDate)}</div>
          </div>
        </div>

        ${renderMandiChartSvg(data.records)}
        ${renderMandiHistoryChartSvg(trendSeries, isTe)}

        <div class="data-table-wrap" style="margin-top:0.75rem;">
          <table class="agro-table">
            <thead>
              <tr>
                <th>${isTe ? 'పంట & గ్రేడ్' : 'Commodity & Grade'}</th>
                <th>${isTe ? 'మార్కెట్ & జిల్లా' : 'Market Yard & District'}</th>
                <th>${isTe ? 'రాక (క్వింటాళ్ళు)' : 'Arrivals (Qtl)'}</th>
                <th>${isTe ? 'కనిష్ట (₹/Qtl)' : 'Min (₹/Qtl)'}</th>
                <th>${isTe ? 'మోడల్ (₹/Qtl)' : 'Modal (₹/Qtl)'}</th>
                <th>${isTe ? 'గరిష్ట (₹/Qtl)' : 'Max (₹/Qtl)'}</th>
                <th>${isTe ? 'తేదీ' : 'Arrival Date'}</th>
              </tr>
            </thead>
            <tbody>
              ${data.records.map((r) => `
                <tr>
                  <td><strong>${global.escapeHtml(r.commodity)}</strong><br><small>${global.escapeHtml([r.variety, r.grade].filter(Boolean).join(' • '))}</small></td>
                  <td>${global.escapeHtml(r.market)}<br><small>${global.escapeHtml([r.district, r.state].filter(Boolean).join(', '))}</small></td>
                  <td>${r.arrivalsQtl != null ? Number(r.arrivalsQtl).toLocaleString('en-IN') : '—'}</td>
                  <td>₹${Number(r.minPrice || 0).toLocaleString('en-IN')}</td>
                  <td><strong style="color:var(--primary);">₹${Number(r.modalPrice || 0).toLocaleString('en-IN')}</strong></td>
                  <td>₹${Number(r.maxPrice || 0).toLocaleString('en-IN')}</td>
                  <td>${global.escapeHtml(r.arrivalDate)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="result-export-bar">
          <button type="button" class="btn-export-pill" id="btn-md-pdf">📄 PDF</button>
          <button type="button" class="btn-export-pill" id="btn-md-xls">📊 Excel</button>
        </div>
      `;

      document.getElementById('btn-md-pdf').onclick = () => {
        const rows = data.records.slice(0, 40).map((r) => [`${r.commodity} (${r.market})`, `Modal Rs.${r.modalPrice} (Min ${r.minPrice} - Max ${r.maxPrice}) / Qtl`]);
        const blob = global.AgroExports.buildPdfBlob('India Mandi Market Prices', `Source: ${data.source} | Date: ${arrDate}`, [{ heading: 'Market Rates', rows }]);
        global.AgroExports.triggerDownload(blob, 'mandi_prices_report.pdf');
      };
      document.getElementById('btn-md-xls').onclick = () => {
        const rows = data.records.map((r) => [r.state, r.district, r.market, r.commodity, r.variety, r.grade || '', r.arrivalsQtl ?? '', r.minPrice, r.modalPrice, r.maxPrice, r.arrivalDate]);
        const blob = global.AgroExports.buildExcelBlob('MandiPrices', ['State', 'District', 'Market', 'Commodity', 'Variety', 'Grade', 'ArrivalsQtl', 'MinPrice', 'ModalPrice', 'MaxPrice', 'Date'], rows);
        global.AgroExports.triggerDownload(blob, 'mandi_prices_report.xls');
      };
    };

    const runFetch = async () => {
      if (typeof document === 'undefined' || !document) return;
      const area = document.getElementById('md-results-area');
      if (area) area.innerHTML = renderMandiSkeleton();
      const stateEl = document.getElementById('md-state');
      const distEl = document.getElementById('md-district');
      const commEl = document.getElementById('md-commodity');
      const data = await fetchMandiPrices({
        state: stateEl ? stateEl.value : 'Telangana',
        district: distEl ? distEl.value.trim() : '',
        commodity: commEl ? commEl.value.trim() : '',
        limit: 200
      });
      paintMandi(data);
    };

    document.getElementById('btn-md-fetch').onclick = runFetch;
    document.getElementById('btn-md-toggle-msp')?.addEventListener('click', () => {
      const mspPanel = document.getElementById('md-msp-panel');
      if (!mspPanel) return;
      if (!mspPanel.innerHTML.trim()) renderMspReferenceTable(document.getElementById('md-commodity')?.value || '');
      mspPanel.style.display = mspPanel.style.display === 'none' ? 'block' : 'none';
    });
    document.getElementById('md-state')?.addEventListener('change', runFetch);
    ['md-district', 'md-commodity'].forEach((id) => {
      document.getElementById(id)?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          runFetch();
        }
      });
    });

    container.querySelectorAll('[data-md-crop]').forEach((btn) => {
      btn.onclick = () => {
        const input = document.getElementById('md-commodity');
        if (input) input.value = btn.getAttribute('data-md-crop') || '';
        runFetch();
      };
    });
    container.querySelectorAll('[data-md-open-tool]').forEach((btn) => {
      btn.onclick = () => global.openTool?.(btn.getAttribute('data-md-open-tool'));
    });

    const renderAlertsPanel = () => {
      const box = document.getElementById('md-alerts-panel');
      if (!box) return;
      const alerts = getPriceAlerts();
      box.innerHTML = `
        <div class="surface-subtle" style="padding:12px 14px; border-radius:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <strong style="font-size:0.9rem;">🔔 ${isTe ? 'పంట మార్కెట్ ధర అలర్ట్‌లు (Price Target Alerts)' : 'Crop-Wise Market Price Alerts'}</strong>
            <span style="font-size:0.78rem; color:var(--muted);">${isTe ? 'లైవ్ మండి ధర ఈ లక్ష్యాన్ని దాటినప్పుడు అలర్ట్ చూపుతుంది' : 'Triggers alert when live mandi modal price meets or exceeds your target'}</span>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <input type="text" id="md-alert-crop" class="form-control" style="max-width:180px; min-height:40px;" placeholder="${isTe ? 'పంట (ఉదా: Cotton)' : 'Crop (e.g. Cotton, Chilli)'}">
            <input type="number" id="md-alert-price" class="form-control" style="max-width:150px; min-height:40px;" placeholder="${isTe ? 'ధర ₹/Qtl' : 'Target ₹/Qtl'}" min="100">
            <button type="button" class="btn-export-pill" id="btn-md-add-alert">+ ${isTe ? 'అలర్ట్ జోడించు' : 'Set Price Alert'}</button>
          </div>
          ${alerts.length ? `
            <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">
              ${alerts.map((a, idx) => `
                <span class="preset-pill" style="display:inline-flex; align-items:center; gap:6px;">
                  ${global.escapeHtml(a.commodity)} ≥ ₹${Number(a.targetPrice).toLocaleString('en-IN')}/Qtl
                  <button type="button" data-del-alert="${idx}" aria-label="Remove alert" style="border:none;background:transparent;cursor:pointer;font-weight:700;">✕</button>
                </span>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;
      document.getElementById('btn-md-add-alert')?.addEventListener('click', () => {
        const crop = document.getElementById('md-alert-crop')?.value?.trim() || '';
        const targetPrice = Number(document.getElementById('md-alert-price')?.value || 0);
        if (!crop || targetPrice <= 0) {
          global.AgroLegacy?.showToast(isTe ? 'దయచేసి పంట పేరు మరియు లక్ష్య ధర నమోదు చేయండి.' : 'Enter both crop name and target ₹/Qtl.');
          return;
        }
        const next = [...getPriceAlerts(), { commodity: crop, targetPrice }];
        safeLSSet(MANDI_ALERTS_KEY, next);
        renderAlertsPanel();
        if (currentMandi) paintMandi(currentMandi);
      });
      box.querySelectorAll('[data-del-alert]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-del-alert'));
          const next = getPriceAlerts().filter((_, i) => i !== idx);
          safeLSSet(MANDI_ALERTS_KEY, next);
          renderAlertsPanel();
          if (currentMandi) paintMandi(currentMandi);
        });
      });
    };

    renderAlertsPanel();
    if (currentMandi && currentMandi.ok && currentMandi.records?.length) paintMandi(currentMandi);
    else runFetch();
  }

  global.AgroLiveAgri = {
    renderWeatherView,
    renderMandiView,
    renderLiveAgriView: renderWeatherView,
    refreshAll: async () => {
      await fetchVillageWeather(lastWeatherQuery || currentWeather?.location?.name || 'Suryapet');
    }
  };
})(window);
