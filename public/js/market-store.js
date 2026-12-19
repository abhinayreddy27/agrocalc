/**
 * AgroCalc 4.0 — Unified Market, Bullion & Weather Data Store
 * - Deduplicates concurrent /api/rates, /api/bullion/latest, /api/mandi & /api/weather requests
 * - Preserves authentic server fetchedAt / publishedAt / observedAt timestamps (never fakes "updated just now" on stale cache)
 * - Synchronizes Gold, Silver, Forex, Mandi, and Weather across Homepage cards, Calculators, and /gold-silver-rates
 * - Enforces permission-based geolocation / manual location preference for Weather (no silent Hyderabad default)
 */
(function (global) {
  'use strict';

  const KEYS = {
    forex: 'agrocalc_store_forex_v1',
    bullion: 'agrocalc_store_bullion_v1',
    weatherLoc: 'agrocalc_weather_location_v1',
    weatherData: 'agrocalc_weather_cache_v2',
    mandi: 'agrocalc_store_mandi_summary_v1'
  };

  const inFlight = Object.create(null);
  const listeners = new Set();

  function esc(v) {
    if (typeof global.escapeHtml === 'function') return global.escapeHtml(v);
    return String(v ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function lsGet(key) {
    try {
      const raw = global.localStorage?.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function lsSet(key, val) {
    try {
      global.localStorage?.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function notify(topic, payload) {
    listeners.forEach((fn) => {
      try { fn(topic, payload); } catch {}
    });
  }

  function subscribe(fn) {
    if (typeof fn === 'function') listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function formatIstTimestamp(isoOrMs) {
    if (!isoOrMs) return null;
    const d = new Date(isoOrMs);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }) + ' IST';
  }

  function formatAge(isoOrMs, isTe) {
    if (!isoOrMs) return isTe ? 'సమయం లేదు' : 'Timestamp unavailable';
    const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
    if (!Number.isFinite(ms)) return isTe ? 'సమయం లేదు' : 'Timestamp unavailable';
    const diffMin = Math.max(0, Math.round((Date.now() - ms) / 60000));
    if (diffMin < 1) return isTe ? 'ఇప్పుడే నవీకరించబడింది' : 'Updated < 1m ago';
    if (diffMin < 60) return isTe ? `${diffMin} ని. క్రితం` : `${diffMin}m ago`;
    const hrs = Math.round(diffMin / 60);
    if (hrs < 48) return isTe ? `${hrs} గం. క్రితం` : `${hrs}h ago`;
    return formatIstTimestamp(ms) || (isTe ? 'పాత డేటా' : 'Older snapshot');
  }

  /**
   * Mutually Exclusive Accessible Status Badge (always text + icon + color token)
   * state: 'loading' | 'fresh' | 'cached' | 'indicative' | 'manual' | 'unavailable' | 'reference'
   */
  function renderStatusBadge(state, label) {
    const isTe = global.STATE?.lang === 'te';
    const map = {
      loading: { cls: 'status-badge status-loading', icon: '◌', fallback: isTe ? 'లోడ్ అవుతోంది...' : 'Loading...' },
      fresh: { cls: 'status-badge status-fresh', icon: '●', fallback: isTe ? 'తాజా డేటా' : 'Fresh' },
      cached: { cls: 'status-badge status-cached', icon: '◷', fallback: isTe ? 'క్యాష్ / ఆలస్యం' : 'Cached' },
      indicative: { cls: 'status-badge status-reference', icon: '◈', fallback: isTe ? 'సూచన ధర' : 'Indicative' },
      manual: { cls: 'status-badge status-reference', icon: '✎', fallback: isTe ? 'మాన్యువల్' : 'Manual' },
      unavailable: { cls: 'status-badge status-unavailable', icon: '✕', fallback: isTe ? 'అందుబాటులో లేదు' : 'Unavailable' },
      reference: { cls: 'status-badge status-reference', icon: 'ℹ', fallback: isTe ? 'సూచన ధర' : 'Reference' }
    };
    const cfg = map[state] || map.reference;
    const text = label || cfg.fallback;
    return `<span class="${cfg.cls}" role="status"><span aria-hidden="true">${cfg.icon}</span><span>${esc(text)}</span></span>`;
  }

  async function fetchJson(url, timeoutMs = 7000, retries = 1) {
    let lastErr = null;
    for (let i = 0; i <= retries; i++) {
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
        const res = await fetch(url, { cache: 'no-cache', signal: ctrl ? ctrl.signal : undefined });
        if (timer) clearTimeout(timer);
        if (res.status >= 500 && i < retries) continue;
        return res;
      } catch (err) {
        lastErr = err;
        if (i >= retries) throw lastErr;
      }
    }
    throw lastErr || new Error('Network error');
  }

  function dedupe(key, force, worker) {
    if (!force && inFlight[key]) return inFlight[key];
    const p = Promise.resolve().then(worker).finally(() => {
      if (inFlight[key] === p) delete inFlight[key];
    });
    inFlight[key] = p;
    return p;
  }

  async function fetchForex(force = false) {
    return dedupe('forex', force, async () => {
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (online && global.location?.protocol !== 'file:') {
        try {
          const res = await fetchJson('/api/rates', 6500, 1);
          if (res.ok) {
            const payload = await res.json();
            if (payload?.forex?.rates?.INR) {
              const out = {
                ok: true,
                state: 'fresh',
                source: payload.forex.source || 'open.er-api.com',
                fetchedAt: payload.forex.fetchedAt || payload.lastUpdated || new Date().toISOString(),
                rates: payload.forex.rates
              };
              lsSet(KEYS.forex, out);
              notify('forex', out);
              return out;
            }
          }
        } catch {}
      }

      if (online) {
        try {
          const res = await fetchJson('https://open.er-api.com/v6/latest/USD', 6500, 1);
          if (res.ok) {
            const data = await res.json();
            if (data?.rates?.INR) {
              const out = {
                ok: true,
                state: 'fresh',
                source: 'open.er-api.com',
                fetchedAt: new Date().toISOString(),
                rates: data.rates
              };
              lsSet(KEYS.forex, out);
              notify('forex', out);
              return out;
            }
          }
        } catch {}
      }

      const cached = lsGet(KEYS.forex);
      if (cached?.rates?.INR) {
        const out = { ...cached, ok: true, state: 'cached', fromCache: true };
        notify('forex', out);
        return out;
      }
      const unavail = { ok: false, state: 'unavailable', source: 'open.er-api.com', fetchedAt: null, rates: null };
      notify('forex', unavail);
      return unavail;
    });
  }

  async function fetchBullionLatest(force = false) {
    return dedupe('bullion', force, async () => {
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (online && global.location?.protocol !== 'file:') {
        try {
          const res = await fetchJson('/api/bullion/latest?live=1', 7500, 1);
          if (res.ok) {
            const data = await res.json();
            if (data && data.ok && Array.isArray(data.rates) && data.rates.length > 0) {
              // Ensure Silver 999 isn't missing due to an intermittent XAG glitch
              if (!data.rates.some((r) => r.metal === 'silver' && r.purity === '999')) {
                const prevSilver = (lsGet(KEYS.bullion)?.rates || []).find((r) => r.metal === 'silver' && r.purity === '999');
                try {
                  const [agRes, fxData] = await Promise.all([
                    fetchJson('https://api.gold-api.com/price/XAG', 5000, 0).catch(() => null),
                    fetchForex(false)
                  ]);
                  const ag = agRes && agRes.ok ? await agRes.json() : null;
                  const xagUsd = Number(ag?.price);
                  const usdInr = Number(fxData?.rates?.INR);
                  if (Number.isFinite(xagUsd) && xagUsd > 0 && Number.isFinite(usdInr) && usdInr > 0) {
                    const round2 = (n) => Math.round(n * 100) / 100;
                    const rawS = round2(((xagUsd / 31.1034768) * usdInr) * 1000);
                    const landedS = round2(rawS * 1.06);
                    data.rates.push({
                      id: 6,
                      metal: 'silver',
                      purity: '999',
                      rate: rawS,
                      rawSpotRate: rawS,
                      indiaLandedRate: landedS,
                      indiaRetailEstRate: round2(landedS * 1.03),
                      unit: '1kg',
                      session: 'SPOT',
                      rateDate: data.rateDate,
                      publishedAt: ag?.updatedAt || data.lastPublishedAt,
                      verified: true,
                      provenance: 'indicative'
                    });
                  } else if (prevSilver) {
                    data.rates.push({ ...prevSilver, provenance: 'cached' });
                  }
                } catch {
                  if (prevSilver) data.rates.push({ ...prevSilver, provenance: 'cached' });
                }
              }
              const provenance = data.provenance || (data.status === 'verified' ? 'published' : data.status === 'spot_indicative' ? 'indicative' : 'cached');
              const stamped = {
                ...data,
                provenance,
                lastFetchedAt: data.lastFetchedAt || new Date().toISOString(),
                storeState: provenance === 'published' ? 'fresh' : provenance === 'indicative' ? 'reference' : 'cached'
              };
              lsSet(KEYS.bullion, stamped);
              lsSet('agrocalc_ibja_latest_cache_v1', stamped);
              notify('bullion', stamped);
              return stamped;
            }
          }
        } catch {}
      }

      // Direct CORS spot fallback if edge route is offline (Gold-API.com XAU/XAG + ExchangeRate-API USD/INR)
      if (online && global.location?.protocol !== 'file:') {
        try {
          const [auRes, agRes, fxData] = await Promise.all([
            fetchJson('https://api.gold-api.com/price/XAU', 6000, 0),
            fetchJson('https://api.gold-api.com/price/XAG', 6000, 0).catch(() => null),
            fetchForex(false)
          ]);
          const au = auRes.ok ? await auRes.json() : null;
          const ag = agRes && agRes.ok ? await agRes.json() : null;
          const xauUsd = Number(au?.price);
          const usdInr = Number(fxData?.rates?.INR);
          if (Number.isFinite(xauUsd) && xauUsd > 0 && Number.isFinite(usdInr) && usdInr > 0) {
            const perG24 = (xauUsd / 31.1034768) * usdInr;
            const round2 = (n) => Math.round(n * 100) / 100;
            const todayIso = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
            const pubAt = au?.updatedAt || new Date().toISOString();
            const src = 'Gold-API.com (Intl. Spot) + ExchangeRate-API (USD/INR)';
            const mkG = (id, purity, ratio) => {
              const raw = round2(perG24 * 10 * ratio);
              const landed = round2(raw * 1.06);
              return { id, metal: 'gold', purity, rate: raw, rawSpotRate: raw, indiaLandedRate: landed, indiaRetailEstRate: round2(landed * 1.03), unit: '10g', session: 'SPOT', rateDate: todayIso, publishedAt: pubAt, verified: true, provenance: 'indicative' };
            };
            const rates = [
              mkG(1, '999', 1),
              mkG(2, '995', 995 / 999),
              mkG(3, '916', 916 / 999),
              mkG(4, '750', 750 / 999),
              mkG(5, '585', 585 / 999)
            ];
            const xagUsd = Number(ag?.price);
            if (Number.isFinite(xagUsd) && xagUsd > 0) {
              const rawS = round2(((xagUsd / 31.1034768) * usdInr) * 1000);
              const landedS = round2(rawS * 1.06);
              rates.push({ id: 6, metal: 'silver', purity: '999', rate: rawS, rawSpotRate: rawS, indiaLandedRate: landedS, indiaRetailEstRate: round2(landedS * 1.03), unit: '1kg', session: 'SPOT', rateDate: todayIso, publishedAt: pubAt, verified: true, provenance: 'indicative' });
            } else {
              const prevSilver = (lsGet(KEYS.bullion)?.rates || []).find((r) => r.metal === 'silver' && r.purity === '999');
              if (prevSilver) rates.push({ ...prevSilver, provenance: 'cached' });
            }
            const spotOut = {
              ok: true,
              status: 'spot_indicative',
              provenance: 'indicative',
              rateType: 'spot_reference',
              indiaCustomsDutyPct: 6,
              rateDate: todayIso,
              activeSession: 'SPOT',
              lastPublishedAt: pubAt,
              lastFetchedAt: new Date().toISOString(),
              source: src,
              storeState: 'reference',
              rates
            };
            lsSet(KEYS.bullion, spotOut);
            lsSet('agrocalc_ibja_latest_cache_v1', spotOut);
            notify('bullion', spotOut);
            return spotOut;
          }
        } catch {}
      }

      const cached = lsGet(KEYS.bullion) || lsGet('agrocalc_ibja_latest_cache_v1');
      if (cached?.ok && Array.isArray(cached.rates) && cached.rates.length > 0) {
        const out = { ...cached, status: 'preserved_last_verified', provenance: 'cached', storeState: 'cached', fromCache: true };
        notify('bullion', out);
        return out;
      }

      const unavail = {
        ok: false,
        status: online ? 'unavailable' : 'offline',
        provenance: 'unavailable',
        storeState: 'unavailable',
        source: 'Manual Quote / Configured Licensed Provider',
        rates: []
      };
      notify('bullion', unavail);
      return unavail;
    });
  }

  function getSavedWeatherLocation() {
    const loc = lsGet(KEYS.weatherLoc);
    if (loc && (loc.name || (Number.isFinite(loc.lat) && Number.isFinite(loc.lon)))) return loc;
    const legacy = lsGet(KEYS.weatherData);
    if (legacy?.location?.name) {
      return {
        name: legacy.location.name,
        mandal: legacy.location.mandal || '',
        district: legacy.location.district || '',
        state: legacy.location.state || 'India',
        lat: legacy.location.lat,
        lon: legacy.location.lon,
        mode: 'manual'
      };
    }
    return null;
  }

  function setSavedWeatherLocation(loc) {
    if (!loc) return;
    lsSet(KEYS.weatherLoc, {
      name: String(loc.name || '').trim(),
      mandal: String(loc.mandal || '').trim(),
      district: String(loc.district || '').trim(),
      state: String(loc.state || 'Telangana').trim(),
      lat: Number.isFinite(Number(loc.lat)) ? Number(loc.lat) : null,
      lon: Number.isFinite(Number(loc.lon)) ? Number(loc.lon) : null,
      mode: loc.mode || 'manual',
      savedAt: new Date().toISOString()
    });
    notify('weather_location', loc);
  }

  async function fetchWeatherSummary(force = false) {
    const savedLoc = getSavedWeatherLocation();
    if (!savedLoc) {
      return { ok: false, state: 'reference', needsSelection: true, location: null };
    }
    const queryLabel = [savedLoc.name, savedLoc.mandal, savedLoc.district].filter(Boolean).join(', ') || savedLoc.name;
    const key = `weather:${savedLoc.lat ?? ''}:${savedLoc.lon ?? ''}:${queryLabel.toLowerCase()}`;

    return dedupe(key, force, async () => {
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (online && global.location?.protocol !== 'file:') {
        try {
          const qs = (Number.isFinite(savedLoc.lat) && Number.isFinite(savedLoc.lon))
            ? `lat=${encodeURIComponent(savedLoc.lat)}&lon=${encodeURIComponent(savedLoc.lon)}&q=${encodeURIComponent(savedLoc.name || 'Selected Location')}`
            : `q=${encodeURIComponent(savedLoc.name || queryLabel)}`;
          const res = await fetchJson(`/api/weather?${qs}`, 8000, 1);
          const ct = res.headers?.get?.('content-type') || '';
          if (ct.includes('application/json')) {
            const data = await res.json();
            if (res.ok && data?.ok) {
              const out = {
                ...data,
                state: 'fresh',
                observedAt: data.lastUpdated || new Date().toISOString()
              };
              lsSet(KEYS.weatherData, out);
              notify('weather', out);
              return out;
            }
          }
        } catch {}
      }

      const cached = lsGet(KEYS.weatherData);
      if (cached?.ok && cached?.current) {
        const out = {
          ...cached,
          state: 'cached',
          status: 'cached',
          fromCache: true,
          observedAt: cached.lastUpdated || cached.observedAt || null
        };
        notify('weather', out);
        return out;
      }

      return { ok: false, state: 'unavailable', location: savedLoc };
    });
  }

  async function fetchMandiSummary(force = false) {
    return dedupe('mandi_summary', force, async () => {
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (online && global.location?.protocol !== 'file:') {
        try {
          const res = await fetchJson('/api/mandi?state=Telangana&limit=8', 7500, 1);
          if (res.ok) {
            const data = await res.json();
            if (data?.ok && Array.isArray(data.records) && data.records.length > 0) {
              const out = {
                ok: true,
                state: 'fresh',
                source: data.source || 'tgmarketing',
                fetchedAt: data.lastUpdated || new Date().toISOString(),
                arrivalDate: data.arrivalDate || data.records[0]?.arrivalDate || '',
                records: data.records
              };
              lsSet(KEYS.mandi, out);
              notify('mandi', out);
              return out;
            }
          }
        } catch {}
      }

      const cached = lsGet(KEYS.mandi);
      if (cached?.ok && Array.isArray(cached.records) && cached.records.length > 0) {
        const out = { ...cached, state: 'cached', fromCache: true };
        notify('mandi', out);
        return out;
      }

      const msp = global.AGRO_RATES_CONFIG?.msp || { paddyGradeA: 2320, cottonLongStaple: 7521 };
      const ref = {
        ok: false,
        state: 'reference',
        source: 'CACP Official MSP Reference',
        fetchedAt: null,
        referenceRate: msp.paddyGradeA,
        referenceLabel: 'Paddy Grade-A MSP',
        records: []
      };
      notify('mandi', ref);
      return ref;
    });
  }

  global.AgroMarketStore = {
    subscribe,
    fetchForex,
    fetchBullionLatest,
    fetchWeatherSummary,
    fetchMandiSummary,
    getSavedWeatherLocation,
    setSavedWeatherLocation,
    formatAge,
    formatIstTimestamp,
    renderStatusBadge,
    getCachedForex: () => lsGet(KEYS.forex),
    getCachedBullion: () => lsGet(KEYS.bullion) || lsGet('agrocalc_ibja_latest_cache_v1'),
    getCachedMandi: () => lsGet(KEYS.mandi)
  };
})(typeof window !== 'undefined' ? window : globalThis);
