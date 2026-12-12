/**
 * AgroCalc 2.0 - Separate Live Weather & Live Mandi Dashboards
 * - Village Weather & Forecast (renderWeatherView)
 * - Telangana & India Mandi Market Prices (renderMandiView)
 * Never displays hardcoded MSP/reference numbers disguised as live rates.
 */
(function (global) {
  'use strict';

  const WEATHER_CACHE_KEY = 'agrocalc_weather_cache_v4';
  const MANDI_CACHE_KEY = 'agrocalc_mandi_cache_v1';
  const QUICK_VILLAGES = ['Suryapet', 'Warangal', 'Khammam', 'Nalgonda', 'Nizamabad', 'Karimnagar', 'Siddipet', 'Miryalaguda'];
  const STATES = ['Telangana', 'Andhra Pradesh', 'Maharashtra', 'Karnataka', 'Madhya Pradesh', 'Punjab', 'Tamil Nadu', 'ALL'];

  let currentWeather = null;
  let currentMandi = null;
  let lastWeatherQuery = 'Suryapet';
  let weatherRetryAt = 0;
  let weatherSearchId = 0;
  let lastMandiFilters = { state: 'Telangana', district: '', commodity: '' };

  function isLocalPreviewEnv() {
    const h = global.location?.hostname || '';
    const p = global.location?.protocol || '';
    return h === 'localhost' || h === '127.0.0.1' || p === 'file:';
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
    const c = code == null || code === '' ? NaN : Number(code);
    if (c === 0) return { icon: '☀️', label: isTe ? 'నిర్మల ఆకాశం' : 'Clear Sky' };
    if (c === 1 || c === 2) return { icon: '🌤️', label: isTe ? 'పాక్షిక మేఘావృతం' : 'Partly Cloudy' };
    if (c === 3) return { icon: '☁️', label: isTe ? 'మేఘావృతం' : 'Overcast' };
    if (c === 45 || c === 48) return { icon: '🌫️', label: isTe ? 'పొగమంచు' : 'Fog / Mist' };
    if (c >= 51 && c <= 57) return { icon: '🌦️', label: isTe ? 'చిరు జల్లులు' : 'Drizzle' };
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return { icon: '🌧️', label: isTe ? 'వర్షం' : 'Rain / Showers' };
    if (c >= 95) return { icon: '⛈️', label: isTe ? 'ఉరుములతో వర్షం' : 'Thunderstorm' };
    return { icon: '🌡️', label: isTe ? 'వాతావరణ స్థితి అందుబాటులో లేదు' : 'Condition unavailable' };
  }


  async function fetchVillageWeather(queryOrCoords) {
    const isTe = global.STATE?.lang === 'te';
    const namedLookup = typeof queryOrCoords === 'string';
    const params = new URLSearchParams(namedLookup
      ? { q: queryOrCoords.trim().replace(/\s+/g, ' '), lang: isTe ? 'te' : 'en' }
      : { lat: String(queryOrCoords.lat), lon: String(queryOrCoords.lon), lang: isTe ? 'te' : 'en' });
    const qs = params.toString();
    const canStore = namedLookup && /^[\p{L}\p{M}][\p{L}\p{M} ,.-]*$/u.test(params.get('q'));
    let failure;
    if (Date.now() < weatherRetryAt) {
      failure = { ok: false, status: 'rate_limited' };
    } else if (global.location?.protocol !== 'file:') {
      try {
        const res = await fetch(`/api/weather?${qs}`, { signal: AbortSignal.timeout(8000) });
        if ((res.headers?.get?.('content-type') || '').includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.ok) {
            if (canStore) safeLSSet(WEATHER_CACHE_KEY, { ...data, requestKey: qs, storedAt: Date.now() });
            return data;
          }
          failure = data;
          if (data.status === 'invalid' || data.status === 'not_found' || data.status === 'unconfigured') return data;
          if (res.status === 429) {
            if (data.status === 'quota_exceeded') {
              const now = new Date();
              weatherRetryAt = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
            } else {
              const seconds = Number(res.headers.get('Retry-After')) || 60;
              weatherRetryAt = Date.now() + Math.min(86400, Math.max(1, seconds)) * 1000;
            }
          }
        }
      } catch {}
    }

    const cached = canStore && safeLSGet(WEATHER_CACHE_KEY);
    if (cached?.ok && cached.requestKey === qs && Date.now() - cached.storedAt < 45 * 60 * 1000) {
      return { ...cached, status: 'cached', cachedOffline: true };
    }
    return failure || { ok: false, status: 'unavailable' };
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
        const res = await fetch(`/api/mandi?${qs.toString()}`, { cache: 'no-cache' });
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

    return `<svg viewBox="0 0 ${w} ${h}" class="chart-bars-svg" role="img" aria-label="Rainfall and temperature forecast">${bars}</svg>`;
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
    const previous = safeLSGet(WEATHER_CACHE_KEY);
    const lang = isTe ? 'te' : 'en';
    const previousKey = new URLSearchParams({ q: lastWeatherQuery, lang }).toString();
    const wx = currentWeather?.lang === lang ? currentWeather
      : previous?.ok && previous.requestKey === previousKey && Date.now() - previous.storedAt < 45 * 60 * 1000
        ? { ...previous, status: 'cached', cachedOffline: true } : null;

    container.innerHTML = `
      <div class="platform-hero">
        <h2>🌦️ ${isTe ? 'గ్రామ స్థాయి వాతావరణం & వర్షపాతం అంచనా' : 'Village Weather & Forecast'}</h2>
        <p>${isTe ? 'ప్రతి గ్రామం/మండలానికి లైవ్ ఉష్ణోగ్రత, వర్షం శాతం, గాలి వేగం, తేమ & పంట పిచికారీ సూచనలు.' : 'Look up weather observations and a short forecast. Availability depends on the selected location.'}</p>
      </div>

      <div class="platform-card">
        <div class="form-grid-2">
          <div class="form-group">
            <label for="wx-village-input">${isTe ? 'గ్రామం / మండలం / జిల్లా పేరు:' : 'Village, mandal or district (India)'}</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="text" id="wx-village-input" class="form-control" maxlength="80" style="min-width:0; min-height:44px;" value="${global.escapeHtml(lastWeatherQuery || wx?.location?.name || 'Suryapet')}" placeholder="e.g. Miryalaguda, Siddipet, Suryapet, Kodad">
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
        <div id="wx-results-area" aria-live="polite" style="margin-top:0.85rem;"></div>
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
        const messages = {
          invalid: ['Enter a valid place name or coordinates.', 'సరైన ప్రదేశం పేరు లేదా అక్షాంశ రేఖాంశాలను నమోదు చేయండి.'],
          not_found: ['No weather location matched. Try a nearby town or include the district.', 'ఈ ప్రదేశం దొరకలేదు. సమీప పట్టణం పేరు లేదా జిల్లా పేరుతో ప్రయత్నించండి.'],
          unconfigured: ['Weather is unavailable on this preview.', 'ఈ ప్రివ్యూలో వాతావరణ సమాచారం అందుబాటులో లేదు.'],
          rate_limited: ['Too many weather requests. Try again shortly.', 'వాతావరణ అభ్యర్థనలు ఎక్కువయ్యాయి. కాసేపటి తర్వాత ప్రయత్నించండి.'],
          quota_exceeded: ['The monthly weather quota has been reached.', 'ఈ నెల వాతావరణ అభ్యర్థనల పరిమితి పూర్తయింది.'],
          unavailable: ['Weather is temporarily unavailable or you are offline.', 'వాతావరణ సమాచారం ప్రస్తుతం అందుబాటులో లేదు లేదా మీరు ఆఫ్‌లైన్‌లో ఉన్నారు.']
        };
        const message = (Object.hasOwn(messages, data.status) ? messages[data.status] : messages.unavailable)[isTe ? 1 : 0];
        area.innerHTML = `<p class="weather-advisory-box">${global.escapeHtml(message)}</p>`;
        return;
      }

      const loc = data.location || {};
      const cur = data.current || {};
      const cond = cur.conditionText ? { label: cur.conditionText, icon: "" } : decodeWeatherCode(cur.weatherCode, isTe);
      const updated = data.lastUpdated ? new Date(data.lastUpdated).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : 'N/A';

      const todayD = (data.daily && data.daily[0]) || {};

      area.innerHTML = `
        <div class="source-badge-strip">
          <span><strong>${isTe ? 'మూలం:' : 'Source:'}</strong> ${data.source === 'WeatherAPI.com' ? '<a href="https://www.weatherapi.com/">Weather data by WeatherAPI.com</a>' : global.escapeHtml(data.source)} • <strong>${isTe ? 'నవీకరణ:' : 'Observed:'}</strong> ${global.escapeHtml(updated)}</span>
          <span class="status-pill ${data.status === 'live' ? 'live' : 'cached'}">${data.status === 'live' ? (isTe ? 'ప్రదాత సమాచారం' : 'Provider data') : (isTe ? 'భద్రపరచిన సమాచారం' : 'Cached')}</span>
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
            <div class="kpi-tile-val">${cur.rainMm ?? '—'} mm</div>
            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${isTe ? `అవకాశం: ${todayD.rainProbPct ?? '—'}%` : `Rain chance: ${todayD.rainProbPct ?? '—'}%`}</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'గాలి వేగం' : 'Wind Speed'}</div>
            <div class="kpi-tile-val">💨 ${cur.windKmh ?? '--'} km/h</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-lbl">${isTe ? 'తేమ (Humidity)' : 'Humidity'}</div>
            <div class="kpi-tile-val">💧 ${cur.humidityPct ?? '--'}%</div>
          </div>
        </div>

        <p>${isTe ? 'వాతావరణం మారవచ్చు. ఖచ్చితత్వం, లభ్యతకు హామీ లేదు. పొలం పనులకు ముందు అధికారిక హెచ్చరికలు మరియు ఉత్పత్తి లేబుల్ చూడండి.' : 'Weather data may be delayed or incomplete, and accuracy and availability are not guaranteed. Check official local warnings and product labels before field work.'}</p>
        <h4>${isTe ? 'వాతావరణ అంచనా' : 'Forecast'}</h4>
        ${renderWeatherChartSvg((data.daily || []).filter((d) => Number.isFinite(d.rainMm) && Number.isFinite(d.tempMaxC)))}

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
                const dc = d.conditionText ? { label: d.conditionText, icon: "" } : decodeWeatherCode(d.weatherCode, isTe);
                return `
                  <tr>
                    <td><strong>${global.escapeHtml(d.date)}</strong></td>
                    <td>${dc.icon} ${global.escapeHtml(dc.label)}</td>
                    <td>${d.tempMaxC ?? '--'}°C / ${d.tempMinC ?? '--'}°C</td>
                    <td>${Number.isFinite(d.rainMm) ? d.rainMm.toFixed(1) : '—'} mm (${d.rainProbPct ?? '—'}%)</td>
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
          { heading: 'Forecast', rows }
        ]);
        global.AgroExports.triggerDownload(blob, `weather_${(loc.name || 'village').toLowerCase()}.pdf`);
      };
      document.getElementById('btn-wx-xls').onclick = () => {
        const rows = (data.daily || []).map((d) => [d.date, d.tempMaxC, d.tempMinC, d.rainMm, d.rainProbPct ?? '', d.windMaxKmh ?? '']);
        const blob = global.AgroExports.buildExcelBlob('Weather', ['Date', 'MaxC', 'MinC', 'RainMm', 'RainProbPct', 'WindKmh'], rows);
        global.AgroExports.triggerDownload(blob, `weather_${(loc.name || 'village').toLowerCase()}.xls`);
      };
      document.getElementById('btn-wx-wa').onclick = () => {
        global.AgroLegacy?.shareWhatsApp(`AgroCalc weather (${loc.name}):\n${cond.label} | Temp: ${cur.tempC}°C\nSource: ${data.source}`);
      };
    };

    const runSearch = async (q) => {
      if (typeof document === 'undefined' || !document) return;
      const area = document.getElementById('wx-results-area');
      if (area) area.innerHTML = `<p>⏳ ${isTe ? 'లైవ్ వాతావరణం లోడ్ అవుతోంది...' : 'Fetching live village weather...'}</p>`;
      const searchId = ++weatherSearchId;
      if (typeof q === 'string') lastWeatherQuery = q.trim().replace(/\s+/g, ' ');
      const data = await fetchVillageWeather(q);
      if (searchId === weatherSearchId && area?.isConnected) {
        currentWeather = data.ok && data.lang === lang ? data : null;
        paintWeather(data);
      }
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
        global.AgroLegacy?.showToast(isTe ? 'ఈ బ్రౌజర్‌లో స్థాన సమాచారం అందుబాటులో లేదు.' : 'Geolocation is unavailable in this browser.');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => runSearch({ lat: pos.coords.latitude, lon: pos.coords.longitude, label: 'My Village (GPS)' }),
        () => global.AgroLegacy?.showToast(isTe ? 'మీ స్థానాన్ని పొందలేకపోయాము. ప్రదేశం పేరుతో వెతకండి.' : 'Unable to get your location. Search by place name instead.')
      );
    };

    if (wx) {
      paintWeather(wx);
      if (wx.status === 'cached' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        runSearch(lastWeatherQuery);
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
            <span class="status-pill ${statusCls}">${data.status === 'unconfigured' ? (isTe ? 'మార్కెట్ ధరలు అందుబాటులో లేవు' : 'Live quotes unavailable') : (isTe ? 'సరిపడే మార్కెట్ లాట్లు లేవు' : 'No matching live lots')}</span>
          </div>
          <div class="weather-advisory-box" style="margin-bottom:0.75rem;">
            ℹ️ ${global.escapeHtml(infoMsg)}
            <div style="margin-top:0.5rem; display:flex; gap:0.5rem; flex-wrap:wrap;">
              <button type="button" class="btn-export-pill" id="btn-md-reset-tg">${isTe ? 'అన్ని తెలంగాణ మార్కెట్లు చూడండి' : 'Show All Live Telangana Markets'}</button>
            </div>
          </div>
          <details open style="margin-top:0.5rem;">
            <summary style="font-weight:700; cursor:pointer; margin-bottom:0.5rem;">${isTe ? 'పాత MSP సూచన ధరలు' : 'Historical MSP reference values'}</summary>
            <p>${isTe ? 'అమ్మకానికి ముందు ప్రస్తుత సీజన్ ధరను అధికారికంగా నిర్ధారించండి.' : 'Verify the applicable season and current procurement rules before using these figures.'}</p>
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
      const pendingSearch = weatherSearchId;
      const data = await fetchVillageWeather(lastWeatherQuery);
      if (pendingSearch === weatherSearchId) currentWeather = data.ok ? data : null;
      return data;
    }
  };
})(window);
