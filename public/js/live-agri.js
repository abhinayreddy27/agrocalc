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
  const QUICK_VILLAGES = ['Suryapet', 'Warangal', 'Khammam', 'Nalgonda', 'Nizamabad', 'Karimnagar', 'Siddipet', 'Miryalaguda'];
  const STATES = ['Telangana', 'Andhra Pradesh', 'Maharashtra', 'Karnataka', 'Madhya Pradesh', 'Punjab', 'Tamil Nadu', 'ALL'];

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
            if (data.ok && Array.isArray(data.records) && data.records.length > 0 && !filters.district && !filters.commodity) {
              safeLSSet(`${MANDI_CACHE_KEY}:${filters.state || 'Telangana'}`, data);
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
      currentMandi = Object.assign({}, cached, { status: 'cached' });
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
  function renderWeatherView(container) {
    if (!container) return;
    const isTe = global.STATE?.lang === 'te';
    const wx = currentWeather || safeLSGet(WEATHER_CACHE_KEY);

    container.innerHTML = `
      <div class="platform-hero">
        <h2>🌦️ ${isTe ? 'గ్రామ స్థాయి వాతావరణం & వర్షపాతం అంచనా' : 'Village Weather & 7-Day Farm Forecast'}</h2>
        <p>${isTe ? 'ప్రతి గ్రామం/మండలానికి లైవ్ ఉష్ణోగ్రత, వర్షం శాతం, గాలి వేగం, తేమ & పంట పిచికారీ సూచనలు.' : 'Live village-level temperature, sky condition, rain probability, wind speed & crop spray advisories (Open-Meteo / IMD model).'}</p>
      </div>

      <div class="platform-card">
        <div class="form-grid-2">
          <div class="form-group">
            <label>${isTe ? 'గ్రామం / మండలం / పట్టణం పేరు:' : 'Search Village, Mandal or Town (India):'}</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="text" id="wx-village-input" class="form-control" value="${global.escapeHtml(lastWeatherQuery || wx?.location?.name || 'Suryapet')}" placeholder="e.g. Miryalaguda, Siddipet, Suryapet, Kodad">
              <button type="button" class="btn-modal-primary" id="btn-wx-search">${isTe ? 'వెతుకు' : 'Check'}</button>
            </div>
          </div>
          <div class="form-group">
            <label>${isTe ? 'త్వరిత ఎంపిక / GPS:' : 'Quick Telangana Towns & GPS:'}</label>
            <div style="display:flex; flex-wrap:wrap; gap:0.35rem;">
              <button type="button" class="preset-pill" id="btn-wx-gps">📍 ${isTe ? 'నా లొకేషన్' : 'Use GPS'}</button>
              ${QUICK_VILLAGES.map((v) => `<button type="button" class="preset-pill" data-wx-city="${v}">${v}</button>`).join('')}
            </div>
          </div>
        </div>
        <div id="wx-results-area" style="margin-top:0.85rem;"></div>
      </div>
    `;

    const paintWeather = (data) => {
      if (typeof document === 'undefined' || !document) return;
      const area = document.getElementById('wx-results-area');
      if (!area) return;
      if (!data) {
        area.innerHTML = `<p style="color:var(--text-muted);">${isTe ? 'వాతావరణం లోడ్ అవుతోంది...' : 'Click Check or select a town to load live weather...'}</p>`;
        return;
      }
      if (!data.ok) {
        area.innerHTML = `
          <div class="source-badge-strip">
            <span><strong>Source:</strong> ${global.escapeHtml(data.source || 'Weather API')}</span>
            <span class="status-pill unavailable">${global.escapeHtml(data.status || 'unavailable')}</span>
          </div>
          <div class="weather-advisory-box" style="border-color:#dc2626; background:#fef2f2; color:#991b1b;">
            ⚠️ ${global.escapeHtml(data.error || 'Weather service unavailable.')}
          </div>
        `;
        return;
      }

      const loc = data.location || {};
      const cur = data.current || {};
      const cond = decodeWeatherCode(cur.weatherCode, isTe);
      const updated = data.lastUpdated ? new Date(data.lastUpdated).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : 'N/A';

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
          <span><strong>${isTe ? 'మూలం (Source):' : 'API Source:'}</strong> ${global.escapeHtml(data.source)} • <strong>${isTe ? 'నవీకరణ:' : 'Last Updated:'}</strong> ${global.escapeHtml(updated)}</span>
          <span class="status-pill ${data.status === 'live' ? 'live' : 'cached'}">${data.status === 'live' ? '🟢 Live' : (data.isStale ? '⚠️ Stale Cache' : '🟠 Cached')}</span>
        </div>

        <h4 style="margin:0 0 0.65rem; display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
          <span>📍 ${global.escapeHtml(loc.name || '')}${loc.district ? ', ' + global.escapeHtml(loc.district) : ''}${loc.state ? ' (' + global.escapeHtml(loc.state) + ')' : ''}</span>
          <span class="status-pill" style="background:var(--green-tint); color:var(--green-deep);">${cond.icon} ${global.escapeHtml(cond.label)}</span>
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
        const blob = global.AgroExports.buildPdfBlob(`Village Weather: ${loc.name}`, `Source: ${data.source} | Updated: ${updated}`, [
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
        global.AgroLegacy?.shareWhatsApp(`🌦️ AgroCalc Village Weather (${loc.name}):\n${cond.icon} ${cond.label} | Temp: ${cur.tempC}°C | Humidity: ${cur.humidityPct}% | Wind: ${cur.windKmh}km/h\nAdvisory: ${advList[0] || ''}\nSource: ${data.source}`);
      };
    };

    const runSearch = async (q) => {
      if (typeof document === 'undefined' || !document) return;
      const area = document.getElementById('wx-results-area');
      if (area) area.innerHTML = `<p>⏳ ${isTe ? 'లైవ్ వాతావరణం లోడ్ అవుతోంది...' : 'Fetching live village weather...'}</p>`;
      const data = await fetchVillageWeather(q);
      paintWeather(data);
    };

    const wxInput = document.getElementById('wx-village-input');
    document.getElementById('btn-wx-search').onclick = () => {
      const val = wxInput.value.trim();
      if (!val) {
        global.AgroLegacy?.showToast(isTe ? 'గ్రామం లేదా పట్టణం పేరు నమోదు చేయండి.' : 'Please enter a village or town name.');
        return;
      }
      runSearch(val);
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
        runSearch(city);
      };
    });
    document.getElementById('btn-wx-gps').onclick = () => {
      if (!navigator.geolocation) {
        global.AgroLegacy?.showToast('Geolocation not supported.');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => runSearch({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'My Village (GPS)' }),
        () => global.AgroLegacy?.showToast('Location permission denied.')
      );
    };

    if (wx) {
      paintWeather(wx);
      if (wx.status === 'cached' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        runSearch(wx.location?.name || 'Suryapet');
      }
    } else {
      runSearch(lastWeatherQuery || 'Suryapet');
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
        <h2>🌾 ${isTe ? 'తెలంగాణ & భారత మండి (మార్కెట్ యార్డ్) ధరలు' : 'Telangana & India Live Mandi Market Prices'}</h2>
        <p>${isTe ? 'తెలంగాణ వ్యవసాయ మార్కెటింగ్ శాఖ (tgmarketing) నుండి అధికారిక కనిష్ట, మోడల్ & గరిష్ట ధరలు (₹/క్వింటాల్).' : 'Official live yard arrival rates (Min, Modal, Max per Quintal) from Govt. of Telangana Marketing & Agmarknet.'}</p>
      </div>

      <div class="platform-card">
        <div class="form-grid-3">
          <div class="form-group">
            <label>${isTe ? 'రాష్ట్రం (State)' : 'State'}</label>
            <select id="md-state" class="select-control">
              ${STATES.map((s) => `<option value="${s}" ${s === (lastMandiFilters.state || 'Telangana') ? 'selected' : ''}>${s === 'ALL' ? 'All India' : s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>${isTe ? 'మార్కెట్ / జిల్లా (ఉదా: వరంగల్, ఖమ్మం)' : 'Market / District (Optional)'}</label>
            <input type="text" id="md-district" class="form-control" value="${global.escapeHtml(lastMandiFilters.district || '')}" placeholder="e.g. Warangal, Khammam, Suryapet, Adilabad">
          </div>
          <div class="form-group">
            <label>${isTe ? 'పంట పేరు (Commodity)' : 'Commodity (Optional)'}</label>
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
          <button type="button" class="btn-modal-primary" id="btn-md-fetch">${isTe ? 'లైవ్ మండి ధరలు తీసుకురా' : 'Fetch Live Mandi Prices'}</button>
          <button type="button" class="btn-export-pill" data-md-open-tool="tool-cotton">Cotton Kaata Slip</button>
          <button type="button" class="btn-export-pill" data-md-open-tool="tool-paddy">Paddy MSP &amp; Yield</button>
          <button type="button" class="btn-export-pill" data-md-open-tool="tool-mirchi">Mirchi Kaata</button>
        </div>
        <div id="md-results-area" style="margin-top:0.9rem;"></div>
      </div>
    `;

    const buildMspReferenceRows = (commodityQuery) => {
      const msp = (global.AGRO_RATES_CONFIG && global.AGRO_RATES_CONFIG.msp) || {
        paddyCommon: 2300,
        paddyGradeA: 2320,
        tgPaddyFineBonus: 500,
        cottonLongStaple: 7521,
        turRedGram: 7550,
        maize: 2225,
        soybean: 4892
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

    const paintMandi = (data) => {
      if (typeof document === 'undefined' || !document) return;
      const area = document.getElementById('md-results-area');
      if (!area || !data) return;

      const updated = data.lastUpdated ? new Date(data.lastUpdated).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : 'Reference';
      const statusCls = data.status === 'live' ? 'live' : data.status === 'cached' ? 'cached' : 'unavailable';
      const selState = document.getElementById('md-state')?.value || 'Telangana';
      const distQ = document.getElementById('md-district')?.value.trim() || '';
      const commQ = document.getElementById('md-commodity')?.value.trim() || '';

      if (!data.ok || !Array.isArray(data.records) || data.records.length === 0) {
        const mspRows = buildMspReferenceRows(commQ);
        const infoMsg = !data.ok
          ? (data.message || data.error || 'Live mandi feed unavailable for this selection.')
          : (isTe
            ? `ఎంచుకున్న ఫిల్టర్ (${selState}${distQ ? ' • ' + distQ : ''}${commQ ? ' • ' + commQ : ''}) కి ఇటీవలి లాట్లు లేవు (మార్కెట్ సెలవు కావచ్చు).`
            : `No live lots matched (${selState}${distQ ? ' • ' + distQ : ''}${commQ ? ' • ' + commQ : ''}) on recent trading days.`);

        area.innerHTML = `
          <div class="source-badge-strip">
            <span><strong>Source:</strong> ${global.escapeHtml(data.source || 'Mandi API')}</span>
            <span class="status-pill ${statusCls}">${data.status === 'unconfigured' ? 'API Key Needed' : 'No Matching Live Lots'}</span>
          </div>
          <div class="weather-advisory-box" style="margin-bottom:0.75rem;">
            ℹ️ ${global.escapeHtml(infoMsg)}
            <div style="margin-top:0.5rem; display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button type="button" class="btn-export-pill" id="btn-md-reset-tg">${isTe ? 'అన్ని తెలంగాణ మార్కెట్లు చూడండి' : 'Show All Live Telangana Markets'}</button>
            </div>
          </div>
          <details open style="margin-top:0.5rem;">
            <summary style="font-weight:700; cursor:pointer; margin-bottom:0.5rem;">📋 ${isTe ? 'ప్రభుత్వ MSP సూచన ధరలు (లైవ్ మార్కెట్ ధరలు కావు)' : 'Official Central CACP / Telangana MSP Reference (Not Live Yard Quotes)'}</summary>
            <div class="data-table-wrap">
              <table class="agro-table">
                <thead>
                  <tr>
                    <th>Commodity</th><th>Reference Agency</th><th>MSP (₹/Qtl)</th><th>With Bonus / Range (₹/Qtl)</th><th>Calculator</th>
                  </tr>
                </thead>
                <tbody>
                  ${(mspRows.length ? mspRows : buildMspReferenceRows('')).map((r) => `
                    <tr>
                      <td><strong>${global.escapeHtml(r.commodity)}</strong><br><small>${global.escapeHtml(r.variety)}</small></td>
                      <td>${global.escapeHtml(r.market)}</td>
                      <td>₹${Number(r.minPrice).toLocaleString('en-IN')}</td>
                      <td><strong style="color:#059669;">₹${Number(r.modalPrice).toLocaleString('en-IN')}</strong></td>
                      <td><button type="button" class="btn-export-pill" data-md-open-tool="${r.tool}">Calculate Sale</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </details>
        `;
        document.getElementById('btn-md-reset-tg')?.addEventListener('click', () => {
          document.getElementById('md-state').value = 'Telangana';
          document.getElementById('md-district').value = '';
          document.getElementById('md-commodity').value = '';
          runFetch();
        });
        area.querySelectorAll('[data-md-open-tool]').forEach((btn) => {
          btn.onclick = () => global.openTool?.(btn.getAttribute('data-md-open-tool'));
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

      area.innerHTML = `
        <div class="source-badge-strip">
          <span><strong>API Source:</strong> ${global.escapeHtml(data.source)} • <strong>Market Date:</strong> ${global.escapeHtml(arrDate)} • <strong>Updated:</strong> ${global.escapeHtml(updated)}</span>
          <span class="status-pill ${statusCls}">${data.status === 'live' ? '🟢 Live' : '🟠 Cached'}</span>
        </div>

        <div class="kpi-grid-4" style="margin-bottom:0.85rem;">
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'మార్కెట్లు / లాట్లు' : 'Yards & Lots'}</div>
            <div class="kpi-tile-val">${uniqueMarkets} / ${data.records.length}</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'గరిష్ట మోడల్ ధర' : 'Top Modal Price'}</div>
            <div class="kpi-tile-val" style="color:#057A55;">${topRec ? `₹${Number(topRec.modalPrice).toLocaleString('en-IN')}` : '--'}</div>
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

        <div class="data-table-wrap" style="margin-top:0.75rem;">
          <table class="agro-table">
            <thead>
              <tr>
                <th>${isTe ? 'పంట & రకం' : 'Commodity'}</th>
                <th>${isTe ? 'మార్కెట్' : 'Market Yard'}</th>
                <th>${isTe ? 'రాక (క్వింటాళ్ళు)' : 'Arrivals (Qtl)'}</th>
                <th>${isTe ? 'కనిష్ట (₹/Qtl)' : 'Min (₹/Qtl)'}</th>
                <th>${isTe ? 'మోడల్ (₹/Qtl)' : 'Modal (₹/Qtl)'}</th>
                <th>${isTe ? 'గరిష్ట (₹/Qtl)' : 'Max (₹/Qtl)'}</th>
                <th>${isTe ? 'తేదీ' : 'Date'}</th>
              </tr>
            </thead>
            <tbody>
              ${data.records.map((r) => `
                <tr>
                  <td><strong>${global.escapeHtml(r.commodity)}</strong><br><small>${global.escapeHtml(r.variety || '')}</small></td>
                  <td>${global.escapeHtml(r.market)}<br><small>${global.escapeHtml(r.state)}</small></td>
                  <td>${r.arrivalsQtl != null ? Number(r.arrivalsQtl).toLocaleString('en-IN') : '—'}</td>
                  <td>₹${Number(r.minPrice || 0).toLocaleString('en-IN')}</td>
                  <td><strong style="color:#057A55;">₹${Number(r.modalPrice || 0).toLocaleString('en-IN')}</strong></td>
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
        const rows = data.records.map((r) => [r.state, r.district, r.market, r.commodity, r.variety, r.arrivalsQtl ?? '', r.minPrice, r.modalPrice, r.maxPrice, r.arrivalDate]);
        const blob = global.AgroExports.buildExcelBlob('MandiPrices', ['State', 'District', 'Market', 'Commodity', 'Variety', 'ArrivalsQtl', 'MinPrice', 'ModalPrice', 'MaxPrice', 'Date'], rows);
        global.AgroExports.triggerDownload(blob, 'mandi_prices_report.xls');
      };
    };

    const runFetch = async () => {
      if (typeof document === 'undefined' || !document) return;
      const area = document.getElementById('md-results-area');
      if (area) area.innerHTML = `<p>⏳ ${isTe ? 'మండి ధరలు లోడ్ అవుతున్నాయి...' : 'Fetching live Mandi rates...'}</p>`;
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
