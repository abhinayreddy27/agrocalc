/**
 * AgroCalc Gold & Silver Module (Official IBJA Benchmark Integration)
 * - Homepage summary card (Gold 24K 999, Silver 999, AM/PM session, publication date, View All Rates)
 * - Dedicated /gold-silver-rates page (Gold 999/995/916/750/585 per 10g, Silver 999 per 1kg, AM/PM, prev rate & daily diff)
 * - Historical Charts (7d, 30d, 90d, 6m, 1y; Metal, Purity, AM/PM filters; zero interpolation)
 * - Jewellery Calculator (Purity, AM/PM, weight g, making charges, GST, breakdown)
 * Never displays placeholder numbers as verified IBJA rates.
 */
(function (global) {
  'use strict';

  const PURITY_LABELS = {
    gold: {
      '999': 'Gold 999 (24K Pure)',
      '995': 'Gold 995 (24K Standard)',
      '916': 'Gold 916 (22K KDM)',
      '750': 'Gold 750 (18K)',
      '585': 'Gold 585 (14K)'
    },
    silver: {
      '999': 'Silver 999 (Fine)'
    }
  };

  let latestPayload = null;
  let historyState = { range: '30d', metal: 'gold', purity: '916', session: 'ALL', data: null };

  const esc = (str) => {
    if (typeof global.escapeHtml === 'function') return global.escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  function formatIstDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }) + ' IST';
  }

  function formatInr(n) {
    if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
    return '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatDiff(diff, diffPct) {
    if (diff === null || diff === undefined || !Number.isFinite(Number(diff))) {
      return '<span class="diff-neutral">—</span>';
    }
    const v = Number(diff);
    const pctStr = diffPct !== null && diffPct !== undefined ? ` (${v > 0 ? '+' : ''}${Number(diffPct).toFixed(2)}%)` : '';
    if (v > 0) return `<span class="diff-up">▲ +₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${pctStr}</span>`;
    if (v < 0) return `<span class="diff-down">▼ -₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${pctStr}</span>`;
    return '<span class="diff-neutral">━ ₹0.00 (0.00%)</span>';
  }

  const LOCAL_IBJA_TRACKER_URL = 'http://127.0.0.1:3456';
  const LATEST_CACHE_KEY = 'agrocalc_ibja_latest_cache_v1';
  const HISTORY_CACHE_PREFIX = 'agrocalc_ibja_history_cache_v1:';

  function isLocalHostEnv() {
    const h = global.location?.hostname || '';
    const p = global.location?.protocol || '';
    return h === 'localhost' || h === '127.0.0.1' || p === 'file:';
  }

  function safeStorageGet(key) {
    try {
      const raw = global.localStorage?.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      global.localStorage?.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function getKolkataClock(now) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(now || new Date());
      const get = (t) => (parts.find((p) => p.type === t) || {}).value || '';
      const dateStr = `${get('year')}-${get('month')}-${get('day')}`;
      const weekday = get('weekday');
      const hour = Number(get('hour'));
      return {
        dateStr,
        weekday,
        hour,
        isWeekend: weekday === 'Sat' || weekday === 'Sun'
      };
    } catch {
      const d = new Date();
      return {
        dateStr: d.toISOString().slice(0, 10),
        weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()],
        hour: d.getHours(),
        isWeekend: d.getDay() === 0 || d.getDay() === 6
      };
    }
  }

  function formatShortDate(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(String(isoDate))) return String(isoDate || '');
    const [y, m, d] = String(isoDate).slice(0, 10).split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString('en-IN', {
      timeZone: 'UTC',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function detectMarketStatus(data) {
    const kolkata = getKolkataClock();
    const rateDate = data?.rateDate || '';
    const isWeekend = Boolean(data?.isWeekend || kolkata.isWeekend);
    const isHoliday = Boolean(
      data?.holidayType === 'holiday' ||
      data?.isHoliday ||
      (!isWeekend && rateDate && rateDate < kolkata.dateStr && kolkata.hour >= 13)
    );
    const isPreMarket = Boolean(
      !isWeekend && !isHoliday && (data?.holidayType === 'pre_market' || (rateDate && rateDate < kolkata.dateStr))
    );
    const isClosed = Boolean(data?.isMarketClosed || isWeekend || isHoliday || isPreMarket);

    return {
      kolkataDate: data?.kolkataDate || kolkata.dateStr,
      weekday: kolkata.weekday,
      rateDate,
      isWeekend,
      isHoliday: isWeekend || isHoliday,
      isPreMarket,
      isClosed,
      type: isWeekend ? 'weekend' : isHoliday ? 'holiday' : isPreMarket ? 'pre_market' : 'open'
    };
  }

  function mapLocalTrackerToLatest(raw) {
    const d = raw?.data;
    const today = d?.today || {};
    const activeSession = d?.activeSession || 'AM';
    const rateDate = d?.rateDate || today.gold999?.date || getKolkataClock().dateStr;
    const mapSpec = [
      { key: 'gold999', metal: 'gold', purity: '999', unit: '10g' },
      { key: 'gold995', metal: 'gold', purity: '995', unit: '10g' },
      { key: 'gold916', metal: 'gold', purity: '916', unit: '10g' },
      { key: 'gold750', metal: 'gold', purity: '750', unit: '10g' },
      { key: 'gold585', metal: 'gold', purity: '585', unit: '10g' },
      { key: 'silver999', metal: 'silver', purity: '999', unit: '1kg' }
    ];
    const rates = [];
    mapSpec.forEach((s) => {
      const item = today[s.key];
      if (!item) return;
      ['AM', 'PM'].forEach((sess) => {
        const val = sess === 'AM' ? item.am : item.pm;
        if (val !== null && val !== undefined && Number.isFinite(Number(val))) {
          rates.push({
            metal: s.metal,
            purity: s.purity,
            unit: s.unit,
            session: sess,
            rate: Number(val),
            rateDate: item.date || rateDate,
            previousRate: item.prevRate ?? null,
            previousDate: item.prevDate ?? null,
            dailyDiff: item.change ?? null,
            dailyDiffPct: item.changePct ?? null,
            verified: true
          });
        }
      });
      if ((item.am == null && item.pm == null) && item.latest != null) {
        rates.push({
          metal: s.metal,
          purity: s.purity,
          unit: s.unit,
          session: activeSession,
          rate: Number(item.latest),
          rateDate: item.date || rateDate,
          previousRate: item.prevRate ?? null,
          previousDate: item.prevDate ?? null,
          dailyDiff: item.change ?? null,
          dailyDiffPct: item.changePct ?? null,
          verified: true
        });
      }
    });
    const kolkata = getKolkataClock();
    const isPreserved = rateDate < kolkata.dateStr;
    return {
      ok: rates.length > 0,
      status: isPreserved ? 'preserved_last_verified' : 'verified',
      source: 'IBJA (India Bullion and Jewellers Association)',
      activeSession,
      rateDate,
      kolkataDate: d?.kolkataDate || kolkata.dateStr,
      lastPublishedAt: raw.lastFetchedAt || new Date().toISOString(),
      lastFetchedAt: raw.lastFetchedAt || new Date().toISOString(),
      isWeekend: Boolean(d?.isWeekend ?? kolkata.isWeekend),
      isHoliday: Boolean(d?.isHoliday),
      isMarketClosed: Boolean(d?.isMarketClosed ?? isPreserved),
      holidayType: d?.holidayType || (kolkata.isWeekend ? 'weekend' : null),
      localTrackerUrl: LOCAL_IBJA_TRACKER_URL,
      rawTracker: d,
      rates
    };
  }

  async function fetchFromLocalTracker() {
    if (!isLocalHostEnv()) return null;
    try {
      const res = await fetch(`${LOCAL_IBJA_TRACKER_URL}/api/rates`, { cache: 'no-cache' });
      if (!res.ok) return null;
      const raw = await res.json();
      if (raw && raw.ok && raw.data) {
        const mapped = mapLocalTrackerToLatest(raw);
        return mapped.ok ? mapped : null;
      }
    } catch {}
    return null;
  }

  async function fetchLatestBullion() {
    if (global.location?.protocol !== 'file:') {
      try {
        const res = await fetch('/api/bullion/latest?live=1', { cache: 'default' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok && Array.isArray(data.rates) && data.rates.length > 0) {
            safeStorageSet(LATEST_CACHE_KEY, data);
            latestPayload = data;
            return data;
          }
        }
      } catch {}
    }

    const localData = await fetchFromLocalTracker();
    if (localData && localData.ok) {
      safeStorageSet(LATEST_CACHE_KEY, localData);
      latestPayload = localData;
      return localData;
    }

    const cached = safeStorageGet(LATEST_CACHE_KEY);
    if (cached && cached.ok && Array.isArray(cached.rates) && cached.rates.length > 0) {
      latestPayload = {
        ...cached,
        status: 'preserved_last_verified',
        fromCache: true
      };
      return latestPayload;
    }

    const kolkata = getKolkataClock();
    latestPayload = {
      ok: false,
      status: 'offline',
      source: 'IBJA (India Bullion and Jewellers Association)',
      kolkataDate: kolkata.dateStr,
      isWeekend: kolkata.isWeekend,
      isMarketClosed: kolkata.isWeekend,
      holidayType: kolkata.isWeekend ? 'weekend' : null,
      rates: [],
      message: 'Unable to reach /api/bullion/latest or local IBJA tracker (127.0.0.1:3456).'
    };
    return latestPayload;
  }

  async function fetchBullionHistory(opts) {
    const qs = new URLSearchParams({
      range: opts.range || '30d',
      metal: opts.metal || 'gold',
      purity: opts.purity || '916',
      session: opts.session || 'ALL',
      live: '1'
    });
    const cacheKey = `${HISTORY_CACHE_PREFIX}${opts.metal || 'gold'}:${opts.purity || '916'}:${opts.session || 'ALL'}`;
    if (global.location?.protocol !== 'file:') {
      try {
        const res = await fetch(`/api/bullion/history?${qs.toString()}`, { cache: 'no-cache' });
        if (res.ok) {
          const json = await res.json();
          if (json && json.ok && Array.isArray(json.records) && json.records.length > 0) {
            safeStorageSet(cacheKey, json);
            return json;
          }
        }
      } catch {}
    }

    if (isLocalHostEnv()) {
      try {
        const res = await fetch(`${LOCAL_IBJA_TRACKER_URL}/api/rates`, { cache: 'no-cache' });
        const raw = await res.json();
        const hist = raw?.data?.history;
        if (hist) {
          const key = `${opts.metal || 'gold'}${opts.purity || '916'}`;
          const records = [];
          const pushRows = (arr, sess) => {
            (arr || []).forEach((row) => {
              if (row[key] != null) {
                const rawDate = String(row.date || '');
                const dmy = rawDate.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
                const isoDate = dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : rawDate;
                records.push({ rateDate: isoDate, session: sess, rate: Number(row[key]) });
              }
            });
          };
          if (!opts.session || opts.session === 'ALL' || opts.session === 'AM') pushRows(hist.am, 'AM');
          if (!opts.session || opts.session === 'ALL' || opts.session === 'PM') pushRows(hist.pm, 'PM');
          if (records.length > 0) {
            records.sort((a, b) => a.rateDate.localeCompare(b.rateDate));
            const out = { ok: true, status: 'verified', records };
            safeStorageSet(cacheKey, out);
            return out;
          }
        }
      } catch {}
    }

    const cachedHist = safeStorageGet(cacheKey);
    if (cachedHist && cachedHist.ok && Array.isArray(cachedHist.records) && cachedHist.records.length > 0) {
      return { ...cachedHist, status: 'preserved_last_verified', fromCache: true };
    }
    return { ok: false, status: 'offline', records: [], message: 'Offline or server unavailable.' };
  }

  function pickRate(rates, metal, purity, preferSession) {
    if (!Array.isArray(rates)) return null;
    if (preferSession) {
      const exact = rates.find((r) => r.metal === metal && r.purity === purity && r.session === preferSession && r.verified === true);
      if (exact) return exact;
    }
    const pm = rates.find((r) => r.metal === metal && r.purity === purity && r.session === 'PM' && r.verified === true);
    if (pm) return pm;
    return rates.find((r) => r.metal === metal && r.purity === purity && r.session === 'AM' && r.verified === true) || null;
  }

  // A. HOMEPAGE GOLD & SILVER SECTION
  async function renderHomepageBullionCard() {
    const mount = document.getElementById('homepage-bullion-section');
    if (!mount) return;
    const isTe = global.STATE?.lang === 'te';

    mount.innerHTML = `
      <div class="bullion-home-card rates-hero-card">
        <div class="bullion-home-top">
          <div>
            <div class="bullion-badge-row">
              <span class="ibja-verified-pill" id="home-ibja-badge">IBJA Verified</span>
              <span class="session-pill" id="home-ibja-session">Live</span>
            </div>
            <h2 class="bullion-home-title bento-serif-title">${isTe ? 'బంగారం మరియు వెండి ధరలు' : 'Gold and Silver Rates'}</h2>
            <p class="bullion-home-sub" id="home-ibja-date">${isTe ? 'రేట్లు లోడ్ అవుతున్నాయి...' : 'Loading IBJA publication time...'}</p>
          </div>
          <a href="./gold-silver-rates.html" class="btn-view-all-bullion" id="btn-view-all-bullion">
            <span>${isTe ? 'అన్ని రేట్లు చూడండి' : 'View all rates'}</span>
          </a>
        </div>

        <div class="bullion-home-grid rates-glass-grid">
          <div class="bullion-tile rates-glass-tile">
            <div class="bullion-tile-head">
              <span class="bullion-metal-tag">Gold 24K • per 10g</span>
            </div>
            <div class="bullion-price-val serif-num" id="home-gold-999"><span class="skeleton-pill"></span></div>
            <div class="bullion-diff-line" id="home-gold-999-diff"></div>
          </div>

          <div class="bullion-tile rates-glass-tile">
            <div class="bullion-tile-head">
              <span class="bullion-metal-tag">Gold 22K • per 10g</span>
            </div>
            <div class="bullion-price-val serif-num" id="home-gold-916"><span class="skeleton-pill"></span></div>
            <div class="bullion-diff-line" id="home-gold-916-diff"></div>
          </div>

          <div class="bullion-tile rates-glass-tile">
            <div class="bullion-tile-head">
              <span class="bullion-metal-tag">Silver • per kg</span>
            </div>
            <div class="bullion-price-val serif-num" id="home-silver-999"><span class="skeleton-pill"></span></div>
            <div class="bullion-diff-line" id="home-silver-999-diff"></div>
          </div>
        </div>

        <details class="rates-tip-collapsible">
          <summary>${isTe ? 'రైతు బంగారం కొనుగోలు సూచన' : 'Farmer Gold Buying Tip'}</summary>
          <div id="home-farmer-gold-tip" style="margin-top:0.45rem; font-size:0.84rem;"></div>
        </details>
      </div>
    `;

    const data = await fetchLatestBullion();
    const badge = document.getElementById('home-ibja-badge');
    const sessEl = document.getElementById('home-ibja-session');
    const dateEl = document.getElementById('home-ibja-date');
    const gVal = document.getElementById('home-gold-999');
    const gDiff = document.getElementById('home-gold-999-diff');
    const g995Val = document.getElementById('home-gold-995');
    const g995Diff = document.getElementById('home-gold-995-diff');
    const g916Val = document.getElementById('home-gold-916');
    const g916Diff = document.getElementById('home-gold-916-diff');
    const sVal = document.getElementById('home-silver-999');
    const sDiff = document.getElementById('home-silver-999-diff');
    const tipEl = document.getElementById('home-farmer-gold-tip');

    const market = detectMarketStatus(data);

    if (!data || !data.ok || !Array.isArray(data.rates) || data.rates.length === 0) {
      const hhmm = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
      if (badge) badge.textContent = market.isHoliday ? (isTe ? 'IBJA • మార్కెట్ సెలవు' : 'IBJA • Market Holiday') : 'IBJA Verified';
      if (sessEl) {
        if (market.isHoliday) {
          sessEl.classList.add('holiday-pill');
          sessEl.textContent = isTe
            ? `ఈరోజు మార్కెట్ సెలవు (${market.weekday})`
            : `Today Market Holiday (${market.weekday})`;
        } else {
          sessEl.textContent = `Offline – last updated ${hhmm}`;
        }
      }
      if (dateEl) {
        dateEl.textContent = market.isHoliday
          ? (isTe
            ? `ఈరోజు (${formatShortDate(market.kolkataDate)}) మార్కెట్ సెలవు • నిన్నటి రేట్లు పొందడానికి ఆన్‌లైన్ కనెక్ట్ చేయండి.`
            : `Today (${formatShortDate(market.kolkataDate)}) is a Market Holiday • Connect online to load last trading day's IBJA close.`)
          : `Offline – last updated ${hhmm} • Open Gold Billing to enter a local quote.`;
      }
      if (gVal) gVal.textContent = market.isHoliday ? (isTe ? 'సెలవు' : 'Holiday') : 'Offline';
      if (g995Val) g995Val.textContent = market.isHoliday ? (isTe ? 'సెలవు' : 'Holiday') : 'Offline';
      if (g916Val) g916Val.textContent = market.isHoliday ? (isTe ? 'సెలవు' : 'Holiday') : 'Offline';
      if (sVal) sVal.textContent = market.isHoliday ? (isTe ? 'సెలవు' : 'Holiday') : 'Offline';
      return;
    }

    const gold999 = pickRate(data.rates, 'gold', '999', data.activeSession);
    const gold995 = pickRate(data.rates, 'gold', '995', data.activeSession);
    const gold916 = pickRate(data.rates, 'gold', '916', data.activeSession);
    const silver999 = pickRate(data.rates, 'silver', '999', data.activeSession);
    const shortRateDate = formatShortDate(data.rateDate);

    if (badge) {
      if (market.isHoliday) {
        badge.textContent = isTe ? '✓ IBJA • గత పనిదినం రేట్లు' : '✓ IBJA • Last Trading Day';
      } else {
        badge.textContent = data.status === 'verified' ? '✓ IBJA Verified Live' : '✓ Last Verified IBJA Rate';
      }
    }
    if (sessEl) {
      if (market.type === 'weekend' || market.type === 'holiday') {
        sessEl.classList.add('holiday-pill');
        sessEl.textContent = isTe
          ? `నేడు సెలవు • ${shortRateDate} ${data.activeSession}`
          : `Today Holiday • Showing ${shortRateDate} ${data.activeSession}`;
      } else if (market.type === 'pre_market') {
        sessEl.classList.add('holiday-pill');
        sessEl.textContent = isTe
          ? `${shortRateDate} ముగింపు • 12:30 AM వరకు`
          : `Yesterday Close (${shortRateDate}) • Pre-Open`;
      } else {
        sessEl.classList.remove('holiday-pill');
        sessEl.textContent = `${data.activeSession} Session`;
      }
    }
    if (dateEl) {
      if (market.type === 'weekend' || market.type === 'holiday') {
        const reasonEn = market.type === 'weekend' ? `Weekend (${market.weekday})` : 'IBJA Holiday';
        const reasonTe = market.type === 'weekend' ? `వారాంతపు సెలవు (${market.weekday})` : 'IBJA సెలవు';
        dateEl.textContent = isTe
          ? `ఈరోజు (${formatShortDate(market.kolkataDate)}) మార్కెట్ సెలవు (${reasonTe}) — నిన్నటి / చివరి పనిదినం రేట్లు (${shortRateDate}, ${data.activeSession} సెషన్) చూపబడుతున్నాయి.`
          : `Today (${formatShortDate(market.kolkataDate)}) is a Market Holiday (${reasonEn}) — Showing previous trading day's IBJA rates (${shortRateDate}, ${data.activeSession} Session).`;
      } else if (market.type === 'pre_market') {
        dateEl.textContent = isTe
          ? `నేటి AM రేట్లు 12:30 PM ISTకి వస్తాయి — ప్రస్తుతానికి చివరి పనిదినం (${shortRateDate}, ${data.activeSession}) రేట్లు చూపబడుతున్నాయి.`
          : `Today's AM benchmark releases at 12:30 PM IST — Showing last trading day close (${shortRateDate}, ${data.activeSession}).`;
      } else {
        dateEl.textContent = `Publication Date: ${shortRateDate} (${formatIstDateTime(data.lastPublishedAt)})`;
      }
    }

    if (gold999 && gVal) {
      gVal.textContent = formatInr(gold999.rate);
      if (gDiff) gDiff.innerHTML = `₹${Math.round(gold999.rate / 10).toLocaleString('en-IN')}/g • ${formatDiff(gold999.dailyDiff, gold999.dailyDiffPct)}`;
      const tGold = document.getElementById('ticker-gold');
      if (tGold) tGold.textContent = `₹${Math.round(gold999.rate).toLocaleString('en-IN')}`;
    } else if (gVal) {
      gVal.textContent = 'Not Published';
    }

    if (gold995 && g995Val) {
      g995Val.textContent = formatInr(gold995.rate);
      if (g995Diff) g995Diff.innerHTML = `₹${Math.round(gold995.rate / 10).toLocaleString('en-IN')}/g • ${formatDiff(gold995.dailyDiff, gold995.dailyDiffPct)}`;
    } else if (g995Val) {
      g995Val.textContent = 'Not Published';
    }

    if (gold916 && g916Val) {
      g916Val.textContent = formatInr(gold916.rate);
      if (g916Diff) g916Diff.innerHTML = `₹${Math.round(gold916.rate / 10).toLocaleString('en-IN')}/g • ${formatDiff(gold916.dailyDiff, gold916.dailyDiffPct)}`;
    } else if (g916Val) {
      g916Val.textContent = 'Not Published';
    }

    const tipBtn = document.getElementById('btn-ibja-tip-toggle');
    if (tipBtn && tipEl) {
      tipBtn.onclick = () => {
        const open = tipEl.style.display === 'none';
        tipEl.style.display = open ? 'block' : 'none';
        tipBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
    }

    if (tipEl && gold916) {
      const perGram916 = Math.round(gold916.rate / 10).toLocaleString('en-IN');
      const diff = Number(gold916.dailyDiff);
      if (Number.isFinite(diff) && diff < 0) {
        tipEl.textContent = isTe
          ? `రైతు సూచన: 22K (916) బంగారం ₹${Math.abs(Math.round(diff))} తగ్గింది (₹${perGram916}/గ్రా). కొనుగోలుకు మంచి సమయం — 3% GST + మేకింగ్ ఛార్జీలు పోల్చి చూడండి.`
          : `Farmer Buying Tip: 22K (916) Gold is down ₹${Math.abs(Math.round(diff))}/10g today (₹${perGram916}/g). Good window to compare jeweller making charges + 3% GST.`;
      } else {
        tipEl.textContent = isTe
          ? `రైతు సూచన: నేటి 22K (916) IBJA ధర ₹${perGram916}/గ్రా. నగలు కొనే ముందు తరుగు (VA%) & 3% GST లెక్కించండి.`
          : `Farmer Buying Tip: Today's 22K (916) IBJA benchmark is ₹${perGram916}/g. Always check wastage (VA%) & 3% GST in the Jewellery Calculator before buying.`;
      }
    }

    if (silver999 && sVal) {
      sVal.textContent = formatInr(silver999.rate);
      if (sDiff) sDiff.innerHTML = `${silver999.session} Session • ${formatDiff(silver999.dailyDiff, silver999.dailyDiffPct)}`;
      const tSilver = document.getElementById('ticker-silver');
      if (tSilver) tSilver.textContent = `₹${Math.round(silver999.rate).toLocaleString('en-IN')}`;
    } else if (sVal) {
      sVal.textContent = 'Not Published';
    }
  }

  // B, C, D. DEDICATED /gold-silver-rates PAGE
  function renderHistoryChartSvg(records, metal, purity) {
    if (!Array.isArray(records) || records.length === 0) {
      return `<div class="bullion-empty-chart">No verified IBJA historical records available for this filter yet. Missing holiday/weekend dates are never interpolated.</div>`;
    }

    const w = 720;
    const h = 230;
    const padL = 68;
    const padR = 24;
    const padT = 24;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const vals = records.map((r) => Number(r.rate));
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(1, maxV - minV);

    const xAt = (idx) => (records.length === 1 ? padL + plotW / 2 : padL + (idx / (records.length - 1)) * plotW);
    const yAt = (val) => padT + plotH - ((val - minV) / span) * plotH;

    const amPoints = records.map((r, i) => (r.session === 'AM' ? { x: xAt(i), y: yAt(Number(r.rate)), r } : null)).filter(Boolean);
    const pmPoints = records.map((r, i) => (r.session === 'PM' ? { x: xAt(i), y: yAt(Number(r.rate)), r } : null)).filter(Boolean);

    const makePolyline = (pts, color) => {
      if (pts.length < 2) return '';
      return `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}" />`;
    };

    const yTicks = [minV, minV + span / 2, maxV].map((v) => {
      const y = yAt(v);
      return `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="4 4" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#64748b">₹${Math.round(v).toLocaleString('en-IN')}</text>
      `;
    }).join('');

    const dots = records.map((r, i) => {
      const x = xAt(i);
      const y = yAt(Number(r.rate));
      const color = r.session === 'PM' ? '#15803d' : '#d97706';
      const showLbl = i === 0 || i === records.length - 1 || i === Math.floor(records.length / 2);
      return `
        <circle cx="${x}" cy="${y}" r="4" fill="${color}" stroke="#fff" stroke-width="1.5">
          <title>${r.rateDate} (${r.session}): ₹${Number(r.rate).toLocaleString('en-IN')}</title>
        </circle>
        ${showLbl ? `<text x="${x}" y="${h - 14}" text-anchor="middle" font-size="10" fill="#475569">${r.rateDate.slice(5)} (${r.session})</text>` : ''}
      `;
    }).join('');

    return `
      <div class="bullion-chart-legend">
        <span><i style="background:#d97706;"></i> AM Rate</span>
        <span><i style="background:#15803d;"></i> PM Rate</span>
        <span style="margin-left:auto; color:var(--text-muted); font-size:0.78rem;">${metal.toUpperCase()} ${purity} • ${records.length} verified points (Asia/Kolkata)</span>
      </div>
      <svg viewBox="0 0 ${w} ${h}" class="chart-bars-svg" role="img" aria-label="IBJA Historical Bullion Chart">
        ${yTicks}
        ${makePolyline(amPoints, '#d97706')}
        ${makePolyline(pmPoints, '#15803d')}
        ${dots}
      </svg>
    `;
  }

  async function initBullionPage() {
    const root = document.getElementById('gold-silver-page-root');
    if (!root) return;

    const data = await fetchLatestBullion();
    const isTe = global.STATE?.lang === 'te';

    const specs = [
      { metal: 'gold', purity: '999', label: 'Gold 999 (24K)', unit: '10g' },
      { metal: 'gold', purity: '995', label: 'Gold 995 (24K)', unit: '10g' },
      { metal: 'gold', purity: '916', label: 'Gold 916 (22K)', unit: '10g' },
      { metal: 'gold', purity: '750', label: 'Gold 750 (18K)', unit: '10g' },
      { metal: 'gold', purity: '585', label: 'Gold 585 (14K)', unit: '10g' },
      { metal: 'silver', purity: '999', label: 'Silver 999', unit: '1kg' }
    ];

    const byKey = (metal, purity, session) =>
      (data?.rates || []).find((r) => r.metal === metal && r.purity === purity && r.session === session && r.verified === true) || null;

    const market = detectMarketStatus(data);
    const shortRateDate = formatShortDate(data?.rateDate);
    const shortToday = formatShortDate(market.kolkataDate);

    const holidayNotice = market.isClosed && data?.ok && (data?.rates || []).length
      ? `<div class="bullion-holiday-banner">
           <span>🗓️</span>
           <div>
             <strong>${
               market.isHoliday
                 ? (isTe ? `ఈరోజు (${shortToday}, ${market.weekday}) IBJA మార్కెట్ సెలవు` : `Today (${shortToday}, ${market.weekday}) is an IBJA Market Holiday`)
                 : (isTe ? `నేటి AM మార్కెట్ 12:30 PM ISTకి ప్రారంభమవుతుంది` : `Today's AM Market Opens at 12:30 PM IST`)
             }</strong>
             <span>${
               isTe
                 ? `ibjarates.com ప్రకారం, సెలవు దినాలలో చివరి పనిదినం (${shortRateDate}, ${esc(data.activeSession)} సెషన్) అధికారిక ధరలు చూపబడుతున్నాయి.`
                 : `Matching ibjarates.com: displaying previous trading day's verified IBJA closing benchmark (${shortRateDate}, ${esc(data.activeSession)} Session).`
             }</span>
           </div>
         </div>`
      : '';

    const statusBanner = !data?.ok || !(data?.rates || []).length
      ? `<div class="bullion-alert-box">
           ⚠️ <strong>${market.isHoliday ? (isTe ? 'మార్కెట్ సెలవు' : 'Market Holiday') : esc(data?.status || 'unconfigured')}:</strong> ${esc(data?.message || 'IBJA verified rates unavailable. No placeholder amounts are displayed.')}
         </div>`
      : `${holidayNotice}<div class="source-badge-strip">
           <span><strong>Official Attribution:</strong> ${esc(data.source)} • <strong>Benchmark Date:</strong> ${esc(shortRateDate || data.rateDate)} • <strong>Last Updated:</strong> ${esc(formatIstDateTime(data.lastPublishedAt))}</span>
           <span class="status-pill ${market.isHoliday ? 'cached' : (data.status === 'verified' ? 'live' : 'cached')}">${
             market.isHoliday
               ? `🗓️ Holiday • ${esc(shortRateDate || data.rateDate)} Data`
               : (data.status === 'verified' ? '✓ Verified IBJA' : '✓ Preserved Last Verified')
           }</span>
         </div>`;

    root.innerHTML = `
      <div class="platform-hero bullion-page-hero">
        <div class="bullion-badge-row">
          <span class="ibja-verified-pill">🪙 IBJA Official Benchmark</span>
          <span class="session-pill">Asia/Kolkata (IST)</span>
        </div>
        <h2>${isTe ? 'అధికారిక IBJA బంగారం & వెండి రేట్లు' : 'Official IBJA Gold & Silver Benchmark Rates'}</h2>
        <p>${isTe ? 'బంగారం 999, 995, 916, 750, 585 (10 గ్రాములు) మరియు వెండి 999 (1 కిలో) AM & PM రేట్లు, చారిత్రక చార్ట్ & ఆభరణాల కాలిక్యులేటర్.' : 'Verified AM & PM rates for Gold (999, 995, 916, 750, 585 per 10g) and Silver (999 per 1kg), historical charts, and GST jewellery calculator.'}</p>
      </div>

      ${statusBanner}

      <!-- SECTION B: IBJA GOLD PULSE BENCHMARK CARDS -->
      <div class="ibja-pulse-wrap">
        <div class="bullion-sec-head" style="margin-bottom:0.75rem;">
          <h3>${
            market.isClosed && data?.ok
              ? (isTe ? `చివరి పనిదినం IBJA రేట్లు (${shortRateDate})` : `Last Trading Day IBJA Rates (${shortRateDate})`)
              : (isTe ? 'నేటి IBJA బెంచ్‌మార్క్ రేట్లు' : "Today's IBJA Benchmark Rates")
          }</h3>
          <span class="bullion-meta-note">${isTe ? 'బంగారం 10గ్రా • వెండి 1కిలో • GST 3% అదనం' : 'Gold per 10g • Silver per 1kg • Excl. 3% GST'}</span>
        </div>

        <div class="ibja-pulse-grid">
          ${specs.map((sp) => {
            const am = byKey(sp.metal, sp.purity, 'AM');
            const pm = byKey(sp.metal, sp.purity, 'PM');
            const ref = pm || am;
            const perUnit = sp.unit === '10g' ? 10 : 1000;
            const perGram = ref ? (Number(ref.rate) / perUnit) : null;
            return `
              <div class="ibja-pulse-card ${sp.metal === 'gold' ? 'gold-card' : 'silver-card'}">
                <div class="ibja-pulse-card-top">
                  <strong>${sp.label}</strong>
                  <span class="ibja-unit-pill">per ${sp.unit}</span>
                </div>
                <div class="ibja-pulse-price-row">
                  <span class="ibja-pulse-price">${ref ? formatInr(ref.rate).replace(/\.00$/, '') : 'Not Published'}</span>
                  ${perGram !== null ? `<span class="ibja-pulse-gram">₹${perGram.toLocaleString('en-IN', { maximumFractionDigits: 1 })} / g</span>` : ''}
                </div>
                <div class="ibja-pulse-diff">${ref ? formatDiff(ref.dailyDiff, ref.dailyDiffPct) : '<span class="diff-neutral">—</span>'}</div>
                <div class="ibja-pulse-sessions">
                  <span>AM: ${am ? formatInr(am.rate).replace(/\.00$/, '') : '—'}</span>
                  <span>PM: ${pm ? formatInr(pm.rate).replace(/\.00$/, '') : '—'}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- SECTION C: HISTORICAL CHARTS -->
      <div class="platform-card ibja-pulse-panel">
        <div class="bullion-sec-head">
          <h3>${isTe ? 'చారిత్రక IBJA ధరల చార్ట్' : 'Historical Price Trend'}</h3>
          <div class="bullion-range-pills" id="bh-range-pills">
            ${[
              ['7d', isTe ? '7 రోజులు' : '7D'],
              ['30d', isTe ? '1 నెల' : '1M'],
              ['90d', isTe ? '3 నెలలు' : '3M'],
              ['6m', isTe ? '6 నెలలు' : '6M'],
              ['1y', isTe ? '1 సం.' : '1Y']
            ].map(([val, lbl]) => `<button type="button" class="platform-tab-btn ${historyState.range === val ? 'active' : ''}" data-bh-range="${val}">${lbl}</button>`).join('')}
          </div>
        </div>

        <div class="form-grid-3" style="margin-top:0.75rem;">
          <div class="form-group">
            <label>${isTe ? 'లోహం (Metal)' : 'Metal'}</label>
            <select id="bh-metal" class="select-control">
              <option value="gold" selected>${isTe ? 'బంగారం (₹ / 10g)' : 'Gold (₹ / 10g)'}</option>
              <option value="silver">${isTe ? 'వెండి (₹ / 1kg)' : 'Silver (₹ / 1kg)'}</option>
            </select>
          </div>
          <div class="form-group">
            <label>${isTe ? 'నాణ్యత (Purity)' : 'Purity'}</label>
            <select id="bh-purity" class="select-control">
              <option value="999">999 (24K)</option>
              <option value="995">995 (24K)</option>
              <option value="916" selected>916 (22K)</option>
              <option value="750">750 (18K)</option>
              <option value="585">585 (14K)</option>
            </select>
          </div>
          <div class="form-group">
            <label>${isTe ? 'సెషన్ (AM / PM)' : 'Session (AM / PM)'}</label>
            <select id="bh-session" class="select-control">
              <option value="ALL" selected>${isTe ? 'AM & PM రెండూ' : 'Both AM & PM'}</option>
              <option value="AM">${isTe ? 'AM ఉదయం' : 'AM Opening'}</option>
              <option value="PM">${isTe ? 'PM సాయంత్రం' : 'PM Closing'}</option>
            </select>
          </div>
        </div>

        <div id="bh-chart-container" style="margin-top:0.75rem;">Loading chart...</div>
      </div>

      <!-- SECTION D: IBJA JEWELLERY CALCULATOR -->
      <div class="platform-card">
        <div class="bullion-sec-head">
          <h3>🧮 ${isTe ? 'IBJA ఆభరణాల కొనుగోలు కాలిక్యులేటర్' : 'IBJA Gold & Silver Jewellery Calculator'}</h3>
          <span class="bullion-meta-note" id="jc-rate-source-badge">${isTe ? 'నాణ్యత & AM/PM ఎంచుకోండి' : 'Select purity & AM/PM session'}</span>
        </div>

        <div class="form-grid-3" style="margin-top:0.75rem;">
          <div class="form-group">
            <label>${isTe ? 'లోహం & నాణ్యత' : 'Metal & Purity'}</label>
            <select id="jc-spec" class="select-control">
              <option value="gold:999">Gold 999 (24K - per 10g)</option>
              <option value="gold:995">Gold 995 (24K - per 10g)</option>
              <option value="gold:916" selected>Gold 916 (22K - per 10g)</option>
              <option value="gold:750">Gold 750 (18K - per 10g)</option>
              <option value="gold:585">Gold 585 (14K - per 10g)</option>
              <option value="silver:999">Silver 999 (per 1kg)</option>
            </select>
          </div>
          <div class="form-group">
            <label>${isTe ? 'IBJA సెషన్' : 'IBJA Session'}</label>
            <select id="jc-session" class="select-control">
              <option value="PM" ${data?.activeSession === 'AM' ? '' : 'selected'}>${isTe ? 'PM సెషన్' : 'PM Session'}</option>
              <option value="AM" ${data?.activeSession === 'AM' ? 'selected' : ''}>${isTe ? 'AM సెషన్' : 'AM Session'}</option>
            </select>
          </div>
          <div class="form-group">
            <label for="jc-rate" id="jc-rate-label">${isTe ? 'బెంచ్‌మార్క్ రేటు (₹ / 10g)' : 'Benchmark Rate (₹ per 10g)'}</label>
            <input type="number" id="jc-rate" class="form-control" min="0" step="0.01" placeholder="${isTe ? 'మాన్యువల్ రేటు నమోదు చేయండి' : 'Enter rate (e.g. 146000)'}">
            <div class="preset-row" id="jc-rate-presets" style="display:none;">
              <button type="button" class="preset-pill" id="btn-jc-use-ref">${isTe ? 'సూచన రేటు వాడు' : 'Use Indicative Market Rate'}</button>
            </div>
          </div>
        </div>

        <div class="form-grid-3">
          <div class="form-group">
            <label>${isTe ? 'బరువు (గ్రాములు)' : 'Weight (Grams)'}</label>
            <input type="number" id="jc-weight" class="form-control" value="10" min="0.01" step="0.01">
          </div>
          <div class="form-group">
            <label>${isTe ? 'మేకింగ్ ఛార్జీలు / తరుగు' : 'Making Charges'}</label>
            <div style="display:flex; gap:0.4rem;">
              <input type="number" id="jc-making" class="form-control" value="350" min="0" step="1">
              <select id="jc-making-mode" class="select-control" style="max-width:120px;">
                <option value="per_g" selected>₹ / gram</option>
                <option value="pct">% of Metal</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>${isTe ? 'GST (%)' : 'Applicable GST (%)'}</label>
            <input type="number" id="jc-gst" class="form-control" value="${(global.AGRO_RATES_CONFIG?.gstSlabs?.jewelleryPct) ?? 3}" min="0" max="28" step="0.1">
          </div>
        </div>

        <button type="button" class="btn-calc-large" id="btn-jc-calc">⚡ ${isTe ? 'బిల్లు లెక్కించు' : 'Calculate Jewellery Estimate'}</button>
        <div id="jc-output" style="margin-top:1rem;"></div>
        <div class="indicative-disclaimer-box">${isTe ? '⚠️ ఇది అంచనా మాత్రమే. ఆభరణాలు కొనుగోలు చేసే ముందు మీ నగల వ్యాపారి వద్ద తుది రేటు నిర్ధారించుకోండి.' : '⚠️ Indicative only. Confirm final jeweller bill rates and hallmarking before purchasing.'}</div>
      </div>
    `;

    // Wire History Chart Filters
    const refreshChart = async () => {
      const metalEl = document.getElementById('bh-metal');
      const purityEl = document.getElementById('bh-purity');
      const sessEl = document.getElementById('bh-session');
      if (metalEl.value === 'silver') {
        purityEl.innerHTML = '<option value="999" selected>999 (Fine Silver)</option>';
      } else if (purityEl.options.length < 5) {
        purityEl.innerHTML = `
          <option value="999">999 (24K)</option>
          <option value="995">995 (24K)</option>
          <option value="916" selected>916 (22K)</option>
          <option value="750">750 (18K)</option>
          <option value="585">585 (14K)</option>
        `;
      }
      historyState.metal = metalEl.value;
      historyState.purity = purityEl.value;
      historyState.session = sessEl.value;
      const box = document.getElementById('bh-chart-container');
      box.innerHTML = '<p>⏳ Loading verified IBJA history...</p>';
      const hist = await fetchBullionHistory(historyState);
      box.innerHTML = renderHistoryChartSvg(hist.records || [], historyState.metal, historyState.purity);
    };

    document.querySelectorAll('[data-bh-range]').forEach((b) => {
      b.onclick = () => {
        document.querySelectorAll('[data-bh-range]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        historyState.range = b.getAttribute('data-bh-range');
        refreshChart();
      };
    });
    document.getElementById('bh-metal').onchange = refreshChart;
    document.getElementById('bh-purity').onchange = refreshChart;
    document.getElementById('bh-session').onchange = refreshChart;
    refreshChart();

    // Wire Calculator
    const INDICATIVE_REF_RATES = {
      'gold:999': 137620,
      'gold:995': 137070,
      'gold:916': 126150,
      'gold:750': 103220,
      'gold:585': 80500,
      'silver:999': 110000
    };

    const syncCalcRateFromIbja = () => {
      const [metal, purity] = document.getElementById('jc-spec').value.split(':');
      const sess = document.getElementById('jc-session').value;
      const rateInput = document.getElementById('jc-rate');
      const rateLbl = document.getElementById('jc-rate-label');
      const badge = document.getElementById('jc-rate-source-badge');
      const presetsWrap = document.getElementById('jc-rate-presets');

      rateLbl.textContent = metal === 'silver' ? 'Benchmark Rate (₹ per 1kg)' : 'Benchmark Rate (₹ per 10g)';
      const match = byKey(metal, purity, sess);
      if (match) {
        rateInput.value = match.rate;
        delete rateInput.dataset.userEdited;
        if (presetsWrap) presetsWrap.style.display = 'none';
        badge.textContent = `✓ Verified IBJA ${sess} Rate (${match.rateDate})`;
        badge.style.color = '#15803d';
      } else {
        const cachedData = safeStorageGet(LATEST_CACHE_KEY);
        const cachedMatch = (cachedData?.rates || []).find((r) => r.metal === metal && r.purity === purity && r.session === sess) ||
          (cachedData?.rates || []).find((r) => r.metal === metal && r.purity === purity);
        if (cachedMatch && Number(cachedMatch.rate) > 0 && rateInput.dataset.userEdited !== '1') {
          rateInput.value = cachedMatch.rate;
          if (presetsWrap) presetsWrap.style.display = 'none';
          badge.textContent = `🟠 Cached IBJA Rate (${cachedMatch.rateDate || 'saved'})`;
          badge.style.color = '#b45309';
        } else {
          if (rateInput.dataset.userEdited !== '1') {
            rateInput.value = INDICATIVE_REF_RATES[`${metal}:${purity}`] || '';
          }
          if (presetsWrap) presetsWrap.style.display = 'flex';
          badge.textContent = `⚠️ IBJA ${sess} unavailable — using editable indicative rate`;
          badge.style.color = '#b45309';
        }
      }
      computeJewellery();
    };

    const computeJewellery = () => {
      const [metal, purity] = document.getElementById('jc-spec').value.split(':');
      const sess = document.getElementById('jc-session').value;
      const rate = parseFloat(document.getElementById('jc-rate').value);
      const weight = parseFloat(document.getElementById('jc-weight').value);
      const makingVal = parseFloat(document.getElementById('jc-making').value) || 0;
      const makingMode = document.getElementById('jc-making-mode').value;
      const gstPct = parseFloat(document.getElementById('jc-gst').value) || 0;
      const out = document.getElementById('jc-output');

      if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(weight) || weight <= 0) {
        out.innerHTML = `<div class="bullion-alert-box">Enter a valid positive rate and weight in grams to compute the jewellery cost breakdown.</div>`;
        return;
      }

      const ratePerGram = metal === 'silver' ? rate / 1000 : rate / 10;
      const baseValue = ratePerGram * weight;
      const makingCharges = makingMode === 'pct' ? baseValue * (makingVal / 100) : makingVal * weight;
      const subtotal = baseValue + makingCharges;
      const gstAmount = subtotal * (gstPct / 100);
      const finalAmount = subtotal + gstAmount;
      const isIbja = Boolean(byKey(metal, purity, sess)) && Number(byKey(metal, purity, sess).rate) === rate;

      out.innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-main">${formatInr(finalAmount)}</div>
          <div class="res-hero-sub">${(PURITY_LABELS[metal] || {})[purity] || purity} • ${weight}g (${sess}) • ${isIbja ? 'IBJA Verified Rate' : 'Manual Rate'}</div>
        </div>
        <div class="breakdown-table-card">
          <div class="breakdown-table-row"><span class="breakdown-row-label">Rate per Gram</span><span class="breakdown-row-val">${formatInr(ratePerGram)} / g</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">Metal Value (${weight}g)</span><span class="breakdown-row-val">${formatInr(baseValue)}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">Making Charges</span><span class="breakdown-row-val">${formatInr(makingCharges)}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">Taxable Subtotal</span><span class="breakdown-row-val">${formatInr(subtotal)}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">Applicable GST (${gstPct}%)</span><span class="breakdown-row-val">${formatInr(gstAmount)}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">Estimated Final Amount</span><span class="breakdown-row-val" style="color:#15803d;">${formatInr(finalAmount)}</span></div>
        </div>
        <div class="result-export-bar">
          <button type="button" class="btn-export-pill" id="jc-pdf">📄 Download PDF</button>
          <button type="button" class="btn-export-pill" id="jc-xls">📊 Download Excel</button>
          <button type="button" class="btn-export-pill" id="jc-wa">💬 WhatsApp</button>
        </div>
      `;

      document.getElementById('jc-pdf').onclick = () => {
        const blob = global.AgroExports?.buildPdfBlob(
          'IBJA Jewellery Cost Estimate',
          `${metal.toUpperCase()} ${purity} (${sess} Session) | Weight: ${weight}g`,
          [{
            heading: 'Cost Breakdown',
            rows: [
              ['Rate Source', isIbja ? 'IBJA Official Verified Rate' : 'Manual User Input'],
              ['Rate per Gram', `Rs.${ratePerGram.toFixed(2)}`],
              ['Metal Value', `Rs.${baseValue.toFixed(2)}`],
              ['Making Charges', `Rs.${makingCharges.toFixed(2)}`],
              [`GST (${gstPct}%)`, `Rs.${gstAmount.toFixed(2)}`],
              ['Estimated Final Amount', `Rs.${finalAmount.toFixed(2)}`]
            ]
          }]
        );
        if (blob) global.AgroExports.triggerDownload(blob, `ibja_jewellery_${metal}_${purity}.pdf`);
      };
      document.getElementById('jc-xls').onclick = () => {
        const blob = global.AgroExports?.buildExcelBlob(
          'JewelleryBill',
          ['Item', 'Value'],
          [
            ['Metal & Purity', `${metal} ${purity}`],
            ['Session', sess],
            ['Rate Source', isIbja ? 'IBJA Verified' : 'Manual'],
            ['Weight (g)', weight],
            ['Rate per Gram', Number(ratePerGram.toFixed(2))],
            ['Metal Value', Number(baseValue.toFixed(2))],
            ['Making Charges', Number(makingCharges.toFixed(2))],
            ['GST Amount', Number(gstAmount.toFixed(2))],
            ['Estimated Final Amount', Number(finalAmount.toFixed(2))]
          ]
        );
        if (blob) global.AgroExports.triggerDownload(blob, `ibja_jewellery_${metal}_${purity}.xls`);
      };
      document.getElementById('jc-wa').onclick = () => {
        const txt = `🪙 AgroCalc Gold & Silver Estimate (${metal.toUpperCase()} ${purity} - ${sess}):\nWeight: ${weight}g | Rate/g: ${formatInr(ratePerGram)}\nMetal: ${formatInr(baseValue)} | Making: ${formatInr(makingCharges)} | GST (${gstPct}%): ${formatInr(gstAmount)}\n👉 Final Estimate: ${formatInr(finalAmount)}`;
        if (global.AgroLegacy?.shareWhatsApp) global.AgroLegacy.shareWhatsApp(txt);
        else window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
      };
    };

    document.getElementById('jc-spec').onchange = syncCalcRateFromIbja;
    document.getElementById('jc-session').onchange = syncCalcRateFromIbja;
    document.getElementById('btn-jc-calc').onclick = computeJewellery;
    document.getElementById('btn-jc-use-ref')?.addEventListener('click', () => {
      const spec = document.getElementById('jc-spec').value;
      const rateEl = document.getElementById('jc-rate');
      if (rateEl) {
        rateEl.value = INDICATIVE_REF_RATES[spec] || 126150;
        rateEl.dataset.userEdited = '1';
        computeJewellery();
      }
    });
    document.getElementById('jc-rate').addEventListener('input', (e) => {
      e.target.dataset.userEdited = '1';
    });
    ['jc-rate', 'jc-weight', 'jc-making', 'jc-making-mode', 'jc-gst'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', computeJewellery);
      el.addEventListener('change', computeJewellery);
    });
    syncCalcRateFromIbja();
  }

  global.AgroBullion = {
    fetchLatestBullion,
    fetchBullionHistory,
    renderHomepageBullionCard,
    initBullionPage,
    formatInr
  };

  if (typeof document !== 'undefined') {
    const boot = () => {
      renderHomepageBullionCard();
      initBullionPage();
      if (!global.__agroBullionPollTimer) {
        const pollMs = isLocalHostEnv() ? 60 * 1000 : 15 * 60 * 1000;
        global.__agroBullionPollTimer = setInterval(() => {
          if (typeof document !== 'undefined' && !document.hidden) {
            renderHomepageBullionCard();
          }
        }, pollMs);
      }
      const langBtn = document.getElementById('lang-toggle-btn');
      if (langBtn) {
        langBtn.addEventListener('click', () => {
          setTimeout(() => {
            renderHomepageBullionCard();
            initBullionPage();
          }, 30);
        });
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(window);
