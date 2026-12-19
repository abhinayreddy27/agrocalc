/**
 * AgroCalc Gold & Silver Module
 * - Centralized Rate Provenance (published | cached | manual | indicative | unavailable)
 * - Homepage Gold 999 / Gold 916 / Silver 999 summary card
 * - Dedicated /gold-silver-rates page with:
 *   * Unit Switching (1g, 8g, 10g, 100g, 1kg) with exact decimal arithmetic & 2-decimal INR formatting
 *   * 3 Primary Cards (Gold 999, Gold 916, Silver 999) + 6-row AM/PM Comparison Table
 *   * Interactive Historical Chart (7D, 1M, 3M, 6M, 1Y) with mobile tap tooltips & zero interpolation
 *   * 2-Column Jewellery Estimator (optional charges defaulting to 0, CGST+SGST split, Exchange, PDF/Excel/WA/Save)
 *   * Gold Utilities (Purity Converter, Weight Converter, Making Charge Comparator, Purchase History)
 * - Independent platform: zero fabricated prices or implied trade-body endorsement.
 */
(function (global) {
  'use strict';

  const PURITY_LABELS = {
    gold: {
      '999': 'Gold 999 (24K Pure)',
      '995': 'Gold 995 (24K Standard)',
      '916': 'Gold 916 (22K BIS)',
      '750': 'Gold 750 (18K)',
      '585': 'Gold 585 (14K)'
    },
    silver: {
      '999': 'Silver 999 (Fine)'
    }
  };

  const UNIT_SPECS = {
    '1g': { label: '1 g', labelTe: '1 గ్రా', grams: 1 },
    '8g': { label: '8 g (1 Savaran)', labelTe: '8 గ్రా (సవరన్)', grams: 8 },
    '10g': { label: '10 g', labelTe: '10 గ్రా', grams: 10 },
    '100g': { label: '100 g', labelTe: '100 గ్రా', grams: 100 },
    '1kg': { label: '1 kg (1,000 g)', labelTe: '1 కిలో', grams: 1000 }
  };

  const LATEST_CACHE_KEY = 'agrocalc_ibja_latest_cache_v1';
  const HISTORY_CACHE_PREFIX = 'agrocalc_ibja_history_cache_v1:';
  const PURCHASE_HISTORY_KEY = 'agrocalc_gold_purchases_v1';
  const LOCAL_TRACKER_URL = 'http://127.0.0.1:3456';

  let latestPayload = null;
  let selectedUnitKey = '10g';
  let historyState = { range: '30d', metal: 'gold', purity: '916', session: 'ALL', source: '', data: null };

  const esc = (str) => {
    if (typeof global.escapeHtml === 'function') return global.escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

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

  function formatIstDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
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
    const pctStr = diffPct !== null && diffPct !== undefined && Number.isFinite(Number(diffPct))
      ? ` (${v > 0 ? '+' : ''}${Number(diffPct).toFixed(2)}%)`
      : '';
    if (v > 0) return `<span class="diff-up">▲ +₹${Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${pctStr}</span>`;
    if (v < 0) return `<span class="diff-down">▼ -₹${Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${pctStr}</span>`;
    return '<span class="diff-neutral">━ ₹0.00 (0.00%)</span>';
  }

  function isLocalHostEnv() {
    const h = global.location?.hostname || '';
    const p = global.location?.protocol || '';
    return h === 'localhost' || h === '127.0.0.1' || p === 'file:';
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

  /**
   * Centralized Provenance Resolver
   * Valid states: 'published' | 'manual' | 'cached' | 'indicative' | 'unavailable'
   */
  function getProvenanceInfo(state, isTe = false, detail = '') {
    const map = {
      loading: {
        state: 'loading',
        label: isTe ? 'ధరలు లోడ్ అవుతున్నాయి...' : 'Loading Rates...',
        badgeCls: 'status-badge status-loading',
        icon: '⏳'
      },
      published: {
        state: 'published',
        label: isTe ? 'ప్రచురించిన ధర' : 'Published Rate',
        badgeCls: 'status-badge status-fresh',
        icon: '●'
      },
      manual: {
        state: 'manual',
        label: isTe ? 'మాన్యువల్ రేటు' : 'Manual Rate',
        badgeCls: 'status-badge status-cached',
        icon: '✎'
      },
      cached: {
        state: 'cached',
        label: isTe ? 'క్యాష్ ధర' : 'Cached Rate',
        badgeCls: 'status-badge status-cached',
        icon: '◷'
      },
      indicative: {
        state: 'indicative',
        label: isTe ? 'సూచన ధర (అంచనా)' : 'Indicative Rate',
        badgeCls: 'status-badge status-reference',
        icon: 'ℹ'
      },
      unavailable: {
        state: 'unavailable',
        label: isTe ? 'అందుబాటులో లేదు' : 'Unavailable Rate',
        badgeCls: 'status-badge status-unavailable',
        icon: '✕'
      }
    };
    const item = map[state] || map.unavailable;
    return {
      ...item,
      text: detail ? `${item.label} (${detail})` : item.label
    };
  }

  function effectiveRateValue(row) {
    if (!row) return null;
    if ((row.session === 'SPOT' || row.provenance === 'indicative') && Number.isFinite(Number(row.indiaLandedRate)) && Number(row.indiaLandedRate) > 0) {
      return Number(row.indiaLandedRate);
    }
    return Number.isFinite(Number(row.rate)) ? Number(row.rate) : null;
  }

  function detectMarketStatus(data) {
    const kolkata = getKolkataClock();
    const rateDate = data?.rateDate || '';
    const isSpotLive = Boolean(data?.activeSession === 'SPOT' || data?.rateType === 'spot_reference');
    const isWeekend = isSpotLive ? false : Boolean(data?.isWeekend || kolkata.isWeekend);
    const isHoliday = isSpotLive
      ? false
      : Boolean(
          data?.holidayType === 'holiday' ||
          data?.isHoliday ||
          (!isWeekend && rateDate && rateDate < kolkata.dateStr && kolkata.hour >= 13)
        );
    const isPreMarket = isSpotLive
      ? false
      : Boolean(!isWeekend && !isHoliday && (data?.holidayType === 'pre_market' || (rateDate && rateDate < kolkata.dateStr)));
    return {
      kolkataDate: kolkata.dateStr,
      weekday: kolkata.weekday,
      rateDate,
      isSpotLive,
      indiaMarketClosed: Boolean(data?.indiaMarketClosed || kolkata.isWeekend),
      isWeekend,
      isHoliday,
      isPreMarket,
      isClosed: isWeekend || isHoliday || isPreMarket,
      type: isWeekend ? 'weekend' : isHoliday ? 'holiday' : isPreMarket ? 'pre_market' : 'open'
    };
  }

  function ratePerGramFromRow(row) {
    const val = effectiveRateValue(row);
    if (val === null) return null;
    const baseGrams = row.unit === '1kg' || (row.metal === 'silver' && !row.unit) ? 1000 : 10;
    return val / baseGrams;
  }

  function scaleRateForUnit(row, targetUnitKey) {
    const perG = ratePerGramFromRow(row);
    const spec = UNIT_SPECS[targetUnitKey];
    if (perG === null || !spec) return null;
    return Math.round(perG * spec.grams * 100) / 100;
  }

  function resolvePayloadProvenance(data) {
    if (!data) return 'loading';
    if (data.status === 'loading' || data.provenance === 'loading') return 'loading';
    if (!data.ok || !Array.isArray(data.rates) || data.rates.length === 0) return 'unavailable';
    if (data.fromCache || data.status === 'preserved_last_verified') return 'cached';
    if (data.provenance && ['published', 'manual', 'cached', 'indicative', 'unavailable'].includes(data.provenance)) {
      return data.provenance;
    }
    if (data.status === 'spot_indicative' || data.rateType === 'spot_reference') return 'indicative';
    return data.status === 'verified' ? 'published' : 'indicative';
  }

  async function fetchLatestBullion(force = false) {
    if (global.AgroMarketStore && !isLocalHostEnv()) {
      const storeData = await global.AgroMarketStore.fetchBullionLatest(force);
      if (storeData) {
        latestPayload = storeData;
        return storeData;
      }
    }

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

    const cached = safeStorageGet(LATEST_CACHE_KEY);
    if (cached && cached.ok && Array.isArray(cached.rates) && cached.rates.length > 0) {
      latestPayload = {
        ...cached,
        status: 'preserved_last_verified',
        provenance: 'cached',
        fromCache: true
      };
      return latestPayload;
    }

    const kolkata = getKolkataClock();
    latestPayload = {
      ok: false,
      status: 'unavailable',
      provenance: 'unavailable',
      source: 'Manual Quote / Configured Licensed Provider',
      kolkataDate: kolkata.dateStr,
      isWeekend: kolkata.isWeekend,
      isMarketClosed: kolkata.isWeekend,
      holidayType: kolkata.isWeekend ? 'weekend' : null,
      rates: [],
      message: 'Live licensed bullion feed is unavailable. Enter your local jeweller quote manually in the calculator.'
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

    const cachedHist = safeStorageGet(cacheKey);
    if (cachedHist && cachedHist.ok && Array.isArray(cachedHist.records) && cachedHist.records.length > 0) {
      return { ...cachedHist, status: 'preserved_last_verified', provenance: 'cached', fromCache: true };
    }

    return { ok: false, status: 'unavailable', provenance: 'unavailable', records: [] };
  }

  function pickRate(rates, metal, purity, session) {
    if (!Array.isArray(rates)) return null;
    return (
      rates.find((r) => r.metal === metal && r.purity === purity && r.session === session && r.verified) ||
      rates.find((r) => r.metal === metal && r.purity === purity && r.session === 'PM' && r.verified) ||
      rates.find((r) => r.metal === metal && r.purity === purity && r.session === 'SPOT' && r.verified) ||
      rates.find((r) => r.metal === metal && r.purity === purity && r.verified) ||
      null
    );
  }

  function pickExactSessionRate(rates, metal, purity, session) {
    if (!Array.isArray(rates)) return null;
    return rates.find((r) => r.metal === metal && r.purity === purity && r.session === session && r.verified) || null;
  }

  // A. HOMEPAGE COMPACT SUMMARY CARD (Gold 999, Gold 916, Silver 999)
  async function renderHomepageBullionCard() {
    const mount = document.getElementById('homepage-bullion-section') || document.getElementById('home-bullion-card');
    if (!mount) return;
    const isTe = global.STATE?.lang === 'te';

    const infoIcon = global.AgroIcons ? global.AgroIcons.render('info', { size: 15 }) : 'ⓘ';
    const calcIcon = global.AgroIcons ? global.AgroIcons.render('calc', { size: 15 }) : '';

    mount.innerHTML = `
      <div class="live-bullion-card rates-glass-card">
        <div class="bullion-card-head rates-glass-head">
          <div class="bullion-title-row">
            <h3 class="bullion-heading">${isTe ? 'బంగారం &amp; వెండి' : 'Gold &amp; Silver'}</h3>
            <button type="button" class="bullion-info-btn" id="btn-bullion-info" aria-label="${isTe ? 'ధరల మూలం వివరాలు' : 'Rate source information'}" aria-expanded="false" aria-controls="bullion-info-popover" title="${isTe ? 'మూలం వివరాలు' : 'Rate source details'}">${infoIcon}</button>
          </div>
          <a href="/gold-silver-rates" class="btn-view-bullion">${isTe ? 'అన్ని ధరలు →' : 'View All Rates →'}</a>
        </div>

        <div class="bullion-meta-strip">
          <span class="bullion-badge-verified" id="home-ibja-badge">${isTe ? 'లోడ్ అవుతోంది' : 'Checking'}</span>
          <span class="bullion-meta-sep" aria-hidden="true">•</span>
          <span class="bullion-session-pill" id="home-ibja-session">IST</span>
          <span class="bullion-sub" id="home-ibja-date">${isTe ? 'ధరలు తనిఖీ...' : 'Syncing...'}</span>
        </div>

        <div class="bullion-info-popover" id="bullion-info-popover" role="region" aria-label="${isTe ? 'రేటు మూలం వివరాలు' : 'Rate source attribution'}" style="display:none;">
          <div class="bullion-info-pop-head">
            <strong>${isTe ? 'ధరల మూలం &amp; సూచన' : 'Source &amp; Rate Details'}</strong>
            <button type="button" class="bullion-info-close" id="btn-bullion-info-close" aria-label="${isTe ? 'మూసివేయి' : 'Close source info'}">✕</button>
          </div>
          <p class="bullion-info-pop-body" id="home-bullion-source-detail">${isTe ? 'లైవ్ ఫీడ్ మూలం &amp; ట్యాక్స్ వివరాల కోసం లోడ్ అవుతోంది...' : 'Loading live provider details and tax notes...'}</p>
        </div>

        <div class="bullion-summary-grid rates-summary-3">
          <div class="bullion-tile rates-glass-tile gold-accent-tile">
            <span class="bullion-metal-tag">Gold 999 • 10g</span>
            <div class="bullion-price-val serif-num" id="home-gold-999"><span class="skeleton-pill"></span></div>
            <div class="bullion-diff-line" id="home-gold-999-diff"></div>
          </div>

          <div class="bullion-tile rates-glass-tile gold-accent-tile">
            <span class="bullion-metal-tag">Gold 916 • 10g</span>
            <div class="bullion-price-val serif-num" id="home-gold-916"><span class="skeleton-pill"></span></div>
            <div class="bullion-diff-line" id="home-gold-916-diff"></div>
          </div>

          <div class="bullion-tile rates-glass-tile silver-accent-tile">
            <span class="bullion-metal-tag">Silver 999 • 1kg</span>
            <div class="bullion-price-val serif-num" id="home-silver-999"><span class="skeleton-pill"></span></div>
            <div class="bullion-diff-line" id="home-silver-999-diff"></div>
          </div>
        </div>

        <div class="bullion-card-foot">
          <a href="/gold-silver-rates#jc-section" class="btn-bullion-jc-link">
            <span class="btn-jc-ic">${calcIcon}</span>
            <span>${isTe ? 'నగల బిల్లు కాలిక్యులేటర్' : 'Jewellery Calculator'}</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    `;

    const infoBtn = document.getElementById('btn-bullion-info');
    const infoPop = document.getElementById('bullion-info-popover');
    const infoClose = document.getElementById('btn-bullion-info-close');
    if (infoBtn && infoPop) {
      const toggleInfo = (open) => {
        const next = typeof open === 'boolean' ? open : infoPop.style.display === 'none';
        infoPop.style.display = next ? 'block' : 'none';
        infoBtn.setAttribute('aria-expanded', String(next));
      };
      infoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleInfo();
      });
      infoClose?.addEventListener('click', () => toggleInfo(false));
      document.addEventListener('click', (e) => {
        if (infoPop.style.display !== 'none' && !infoPop.contains(e.target) && e.target !== infoBtn) {
          toggleInfo(false);
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && infoPop.style.display !== 'none') toggleInfo(false);
      });
    }

    const data = await fetchLatestBullion();
    if (typeof document === 'undefined') return;
    const badge = document.getElementById('home-ibja-badge');
    const sessEl = document.getElementById('home-ibja-session');
    const dateEl = document.getElementById('home-ibja-date');
    const gVal = document.getElementById('home-gold-999');
    const gDiff = document.getElementById('home-gold-999-diff');
    const g916Val = document.getElementById('home-gold-916');
    const g916Diff = document.getElementById('home-gold-916-diff');
    const sVal = document.getElementById('home-silver-999');
    const sDiff = document.getElementById('home-silver-999-diff');
    const srcDetailEl = document.getElementById('home-bullion-source-detail');

    const market = detectMarketStatus(data);
    const provKey = resolvePayloadProvenance(data);
    const provInfo = getProvenanceInfo(provKey, isTe);

    if (badge) {
      badge.className = provInfo.badgeCls;
      badge.textContent = market.isHoliday && data?.ok ? (isTe ? 'గత పనిదినం' : 'Last Trading Day') : provInfo.label;
      badge.setAttribute('data-status-state', provKey);
    }

    if (!data || !data.ok || !Array.isArray(data.rates) || data.rates.length === 0) {
      if (badge && market.isHoliday) {
        badge.textContent = isTe ? 'మార్కెట్ సెలవు' : 'Market Holiday';
      }
      if (sessEl) {
        sessEl.classList.remove('holiday-pill');
        sessEl.textContent = market.isHoliday
          ? (isTe ? `సెలవు (${market.weekday})` : `Market Holiday (${market.weekday})`)
          : (isTe ? 'మాన్యువల్ ఎంట్రీ' : 'Manual Quote');
      }
      if (dateEl) {
        dateEl.textContent = market.isHoliday
          ? (isTe ? `${formatShortDate(market.kolkataDate)} (సెలవు)` : `${formatShortDate(market.kolkataDate)} (Holiday)`)
          : (isTe ? 'మాన్యువల్ ధర' : 'Manual rate active');
      }
      if (srcDetailEl) {
        srcDetailEl.textContent = market.isHoliday
          ? (isTe
            ? `ఈరోజు (${formatShortDate(market.kolkataDate)}) మార్కెట్ సెలవు • కాలిక్యులేటర్‌లో స్థానిక ధర నమోదు చేయండి.`
            : `Today (${formatShortDate(market.kolkataDate)}) is a Market Holiday. Open Jewellery Calculator to enter a local quote.`)
          : (isTe
            ? 'లైవ్ ఫీడ్ కన్ఫిగర్ కాలేదు — నగల కాలిక్యులేటర్‌లో మీ స్థానిక ధర నమోదు చేయండి.'
            : 'No live feed connected. Jewellery Calculator works independently with local quotes (1.5% CGST + 1.5% SGST).');
      }
      const fallbackTxt = market.isHoliday ? (isTe ? 'సెలవు' : 'Holiday') : 'Unavailable';
      if (gVal) gVal.textContent = fallbackTxt;
      if (g916Val) g916Val.textContent = fallbackTxt;
      if (sVal) sVal.textContent = fallbackTxt;
      return;
    }

    const gold999 = pickRate(data.rates, 'gold', '999', data.activeSession);
    const gold916 = pickRate(data.rates, 'gold', '916', data.activeSession);
    const silver999 = pickRate(data.rates, 'silver', '999', data.activeSession);
    const shortRateDate = formatShortDate(data.rateDate);

    if (badge) {
      if (market.isSpotLive) {
        badge.textContent = isTe ? 'భారత అంచనా (+6% సుంకం)' : 'Est. India (+6% Duty)';
      } else {
        badge.textContent = market.isHoliday ? (isTe ? 'గత పనిదినం' : 'Last Trading Day') : provInfo.label;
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
          ? `${shortRateDate} ముగింపు`
          : `Last Close (${shortRateDate})`;
      } else if (data.activeSession === 'SPOT' || data.rateType === 'spot_reference') {
        sessEl.classList.remove('holiday-pill');
        sessEl.textContent = isTe ? 'లైవ్ స్పాట్' : 'Live Intl. Spot';
      } else {
        sessEl.classList.remove('holiday-pill');
        sessEl.textContent = `${data.activeSession} Session`;
      }
    }
    if (dateEl) {
      const shortIst = formatIstDateTime(data.lastPublishedAt);
      if (market.type === 'weekend' || market.type === 'holiday') {
        dateEl.textContent = isTe ? `మార్కెట్ సెలవు • ${shortRateDate}` : `Market Holiday • ${shortRateDate}`;
      } else if (market.isSpotLive && market.indiaMarketClosed) {
        dateEl.textContent = isTe ? `${shortRateDate} • IBJA వారాంతం` : `${shortRateDate} • IBJA Weekend`;
      } else {
        dateEl.textContent = shortIst || shortRateDate;
      }
    }
    if (srcDetailEl) {
      const eff999 = effectiveRateValue(gold999);
      const eff22 = effectiveRateValue(gold916);
      const per22 = eff22 ? formatInr(eff22 / 10) : '—';
      const raw999 = gold999?.rawSpotRate ? formatInr(gold999.rawSpotRate) : null;
      if (market.type === 'weekend' || market.type === 'holiday') {
        const reasonEn = market.type === 'weekend' ? `Weekend (${market.weekday})` : 'Market Holiday';
        srcDetailEl.textContent = isTe
          ? `మూలం: ${esc(data.source || 'Benchmark')} • ${reasonEn} — ${shortRateDate} (${data.activeSession}) రేట్లు చూపబడుతున్నాయి.`
          : `Source: ${esc(data.source || 'Benchmark')} • ${reasonEn}. Showing previous trading session (${shortRateDate}, ${data.activeSession}). Excl. 3% GST.`;
      } else if (data.activeSession === 'SPOT' || data.rateType === 'spot_reference') {
        srcDetailEl.textContent = isTe
          ? `మూలం: ${esc(data.source || 'Spot Feed')} • భారత అంచనా (+6% దిగుమతి సుంకం, 3% GST అదనం): 22K ${per22}/g${raw999 ? ` (రా స్పాట్ 24K: ${raw999}/10g)` : ''}.`
          : `Source: ${esc(data.source || 'Spot Feed')} • Est. India pre-GST price (+6% customs duty on Intl. Spot): 22K ${per22}/g${raw999 ? `, Raw Spot 24K: ${raw999}/10g` : ''}. Excl. making charges & 3% GST.`;
      } else {
        srcDetailEl.textContent = isTe
          ? `మూలం: ${esc(data.source || 'Benchmark Feed')} • ${shortRateDate} (${formatIstDateTime(data.lastPublishedAt)}).`
          : `Source: ${esc(data.source || 'Benchmark Feed')} • ${shortRateDate} (${formatIstDateTime(data.lastPublishedAt)}). Excl. making charges & 3% GST.`;
      }
    }

    const formatHomeInr = (n) => {
      if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
      return '₹' + Math.round(Number(n)).toLocaleString('en-IN');
    };
    const g999Eff = effectiveRateValue(gold999);
    const g916Eff = effectiveRateValue(gold916);
    const s999Eff = effectiveRateValue(silver999);
    if (g999Eff !== null && gVal) {
      gVal.textContent = formatHomeInr(g999Eff);
      if (gDiff) gDiff.innerHTML = `${formatHomeInr(g999Eff / 10)}/g`;
    } else if (gVal) {
      gVal.textContent = 'Not Published';
    }

    if (g916Eff !== null && g916Val) {
      g916Val.textContent = formatHomeInr(g916Eff);
      if (g916Diff) g916Diff.innerHTML = `${formatHomeInr(g916Eff / 10)}/g`;
    } else if (g916Val) {
      g916Val.textContent = 'Not Published';
    }

    if (s999Eff !== null && sVal) {
      sVal.textContent = formatHomeInr(s999Eff);
      if (sDiff) sDiff.innerHTML = `${formatHomeInr(s999Eff / 1000)}/g`;
    } else if (sVal) {
      sVal.textContent = 'Not Published';
    }
  }

  // C. HISTORICAL CHART (SVG WITH MOBILE-FRIENDLY TAP/HOVER TOOLTIP, ZERO INTERPOLATION)
  function renderHistoryChartSvg(records, metal, purity, sourceLabel, rangeLabel) {
    if (!Array.isArray(records) || records.length === 0) {
      return `<div class="bullion-empty-chart">Historical benchmark points unavailable for this filter. Missing holidays/weekends and unconfigured feeds are never interpolated or fabricated.</div>`;
    }

    const w = 720;
    const h = 236;
    const padL = 74;
    const padR = 24;
    const padT = 22;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const vals = records.map((r) => Number(r.rate)).filter((v) => Number.isFinite(v));
    if (!vals.length) {
      return `<div class="bullion-empty-chart">No numeric observations returned.</div>`;
    }
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(1, maxV - minV);

    const xAt = (idx) => (records.length === 1 ? padL + plotW / 2 : padL + (idx / (records.length - 1)) * plotW);
    const yAt = (val) => padT + plotH - ((val - minV) / span) * plotH;

    const amPoints = records.map((r, i) => (r.session === 'AM' ? { x: xAt(i), y: yAt(Number(r.rate)), r } : null)).filter(Boolean);
    const pmPoints = records.map((r, i) => (r.session === 'PM' ? { x: xAt(i), y: yAt(Number(r.rate)), r } : null)).filter(Boolean);

    const makePolyline = (pts, color) => {
      if (pts.length < 2) return '';
      return `<polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}" />`;
    };

    const yTicks = [minV, minV + span / 2, maxV].map((v) => {
      const y = yAt(v);
      return `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#e2e8e4" stroke-dasharray="4 4" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#52665D">₹${Math.round(v).toLocaleString('en-IN')}</text>
      `;
    }).join('');

    const firstDate = records[0]?.rateDate || '';
    const lastDate = records[records.length - 1]?.rateDate || '';

    const dots = records.map((r, i) => {
      const x = xAt(i);
      const y = yAt(Number(r.rate));
      const color = r.session === 'PM' ? '#087F5B' : '#B88719';
      const showLbl = i === 0 || i === records.length - 1 || i === Math.floor(records.length / 2);
      return `
        <circle class="bh-chart-pt" data-pt-date="${esc(r.rateDate)}" data-pt-sess="${esc(r.session)}" data-pt-rate="${Number(r.rate)}" cx="${x}" cy="${y}" r="5.5" fill="${color}" stroke="#fff" stroke-width="1.8" tabindex="0" role="button" aria-label="${esc(r.rateDate)} ${esc(r.session)} ${formatInr(r.rate)}">
          <title>${esc(r.rateDate)} (${esc(r.session)}): ${formatInr(r.rate)}</title>
        </circle>
        ${showLbl ? `<text x="${x}" y="${h - 12}" text-anchor="middle" font-size="10" fill="#52665D">${esc(r.rateDate.slice(5))} (${esc(r.session)})</text>` : ''}
      `;
    }).join('');

    return `
      <div class="bullion-chart-legend">
        <span><i style="background:#B88719;"></i> AM Session</span>
        <span><i style="background:#087F5B;"></i> PM Session</span>
        <span style="margin-left:auto; color:var(--muted); font-size:0.78rem;">${esc(metal.toUpperCase())} ${esc(purity)} • ${esc(firstDate)} to ${esc(lastDate)} (${records.length} points • ${esc(sourceLabel || 'Benchmark Feed')})</span>
      </div>
      <div class="bh-tooltip-bar" id="bh-chart-tooltip" aria-live="polite">
        <span>Tap or hover any point on the chart to inspect exact date &amp; session price (${esc(rangeLabel)}).</span>
      </div>
      <svg viewBox="0 0 ${w} ${h}" class="chart-bars-svg" role="img" aria-label="Historical Gold and Silver Price Chart">
        ${yTicks}
        ${makePolyline(amPoints, '#B88719')}
        ${makePolyline(pmPoints, '#087F5B')}
        ${dots}
      </svg>
    `;
  }

  // B, C, D, E. DEDICATED /gold-silver-rates PAGE (Renders ALL components immediately before async fetch)
  async function initBullionPage() {
    const root = document.getElementById('gold-silver-page-root');
    if (!root || typeof document === 'undefined') return;
    const isTe = global.STATE?.lang === 'te';
    const initSeq = (global.__agroBullionInitSeq = (global.__agroBullionInitSeq || 0) + 1);

    let data = {
      ok: false,
      status: 'loading',
      provenance: 'loading',
      rates: []
    };

    const specs = [
      { metal: 'gold', purity: '999', label: 'Gold 999', sub: '24K Pure', unit: '10g' },
      { metal: 'gold', purity: '995', label: 'Gold 995', sub: '24K Std', unit: '10g' },
      { metal: 'gold', purity: '916', label: 'Gold 916', sub: '22K BIS', unit: '10g' },
      { metal: 'gold', purity: '750', label: 'Gold 750', sub: '18K', unit: '10g' },
      { metal: 'gold', purity: '585', label: 'Gold 585', sub: '14K', unit: '10g' },
      { metal: 'silver', purity: '999', label: 'Silver 999', sub: 'Fine Silver', unit: '1kg' }
    ];

    const byKey = (metal, purity, session) =>
      (data?.rates || []).find((r) => r.metal === metal && r.purity === purity && r.session === session && r.verified === true) || null;

    const renderStatusAndHoliday = () => {
      const market = detectMarketStatus(data);
      const provKey = resolvePayloadProvenance(data);
      const provInfo = getProvenanceInfo(provKey, isTe);
      const shortRateDate = formatShortDate(data?.rateDate);
      const shortToday = formatShortDate(market.kolkataDate);

      const statusSlot = document.getElementById('bullion-status-slot');
      if (statusSlot) {
        if (provKey === 'loading') {
          statusSlot.innerHTML = `<div class="source-badge-strip bullion-status-bar"><span class="${provInfo.badgeCls}">${provInfo.icon} ${esc(provInfo.label)}</span><span>${isTe ? 'లైవ్ ధరలు లోడ్ అవుతున్నాయి — క్రింది ఆభరణాల కాలిక్యులేటర్ వెంటనే పనిచేస్తుంది.' : 'Checking live rates — Manual Jewellery Calculator below works offline and independently.'}</span></div>`;
        } else if (!data?.ok || !(data?.rates || []).length) {
          statusSlot.innerHTML = `<div class="source-badge-strip bullion-status-bar"><span class="${provInfo.badgeCls}">${provInfo.icon} ${esc(provInfo.label)}</span><span>${esc(data?.message || 'Licensed bullion rate feed unavailable. Enter a manual rate in the Jewellery Calculator below.')}</span></div>`;
        } else {
          statusSlot.innerHTML = `<div class="source-badge-strip bullion-status-bar"><span class="${provInfo.badgeCls}">${provInfo.icon} ${esc(market.isHoliday ? `Holiday Snapshot (${shortRateDate})` : provInfo.label)}</span><span><strong>${isTe ? 'మూలం:' : 'Source:'}</strong> ${esc(data.source || 'Benchmark Feed')} • <strong>${isTe ? 'తేదీ / సెషన్:' : 'Date & Session:'}</strong> ${esc(shortRateDate || data.rateDate)} (${esc(data.activeSession || 'PM')}) • <strong>IST:</strong> ${esc(formatIstDateTime(data.lastPublishedAt))}</span></div>`;
        }
      }

      const holidaySlot = document.getElementById('bullion-holiday-slot');
      if (holidaySlot) {
        holidaySlot.innerHTML = market.isClosed && data?.ok && (data?.rates || []).length
          ? `<div class="bullion-holiday-banner">
               <div>
                 <strong>${
                   market.isHoliday
                     ? (isTe ? `ఈరోజు (${shortToday}, ${market.weekday}) మార్కెట్ సెలవు` : `Today (${shortToday}, ${market.weekday}) is a Market Holiday`)
                     : (isTe ? 'నేటి సెషన్ ప్రారంభం కాలేదు' : 'Pre-Open Session Window')
                 }</strong> — <span>${
                   isTe
                     ? `చివరి పనిదినం (${shortRateDate}, ${esc(data.activeSession)}) రేట్లు చూపబడుతున్నాయి.`
                     : `Showing last trading day's snapshot (${shortRateDate}, ${esc(data.activeSession)}). Missing sessions remain Marked Not Published.`
                 }</span>
               </div>
             </div>`
          : '';
      }
      return { market, provKey, shortRateDate };
    };

    const renderPrimaryAndTable = () => {
      const unitSpec = UNIT_SPECS[selectedUnitKey] || UNIT_SPECS['10g'];
      const primarySpecs = [specs[0], specs[2], specs[5]]; // Gold 999, Gold 916, Silver 999
      const isLoading = resolvePayloadProvenance(data) === 'loading';
      const shortRateDate = formatShortDate(data?.rateDate);

      const primaryHtml = primarySpecs.map((sp) => {
        const am = byKey(sp.metal, sp.purity, 'AM');
        const pm = byKey(sp.metal, sp.purity, 'PM');
        const spotRow = byKey(sp.metal, sp.purity, 'SPOT');
        const ref = pm || am || spotRow;
        const scaled = ref ? scaleRateForUnit(ref, selectedUnitKey) : null;
        const perG = ref ? ratePerGramFromRow(ref) : null;
        return `
          <div class="bullion-primary-card ${sp.metal === 'gold' ? 'gold-primary' : 'silver-primary'}">
            <div class="bpc-top">
              <div>
                <strong>${esc(sp.label)}</strong>
                <span class="bpc-sub">${esc(sp.sub)}</span>
              </div>
              <span class="bpc-unit-chip">${esc(unitSpec.label)}</span>
            </div>
            <div class="bpc-price serif-num">${scaled !== null ? formatInr(scaled) : (isLoading ? '<span class="skeleton-pill"></span>' : 'Not Published')}</div>
            <div class="bpc-meta-row">
              <span>${perG !== null ? `${formatInr(perG)} / g${spotRow && !pm && !am ? ' (Spot Ref)' : ''}` : (isLoading ? 'Loading...' : 'No feed rate')}</span>
              <span>${ref ? formatDiff(ref.dailyDiff ? (ref.dailyDiff / (ref.unit === '1kg' ? 1000 : 10)) * unitSpec.grams : null, ref.dailyDiffPct) : ''}</span>
            </div>
            <div class="bpc-sessions">
              <span>AM: ${am ? formatInr(scaleRateForUnit(am, selectedUnitKey)) : 'Not Published'}</span>
              <span>PM: ${pm ? formatInr(scaleRateForUnit(pm, selectedUnitKey)) : 'Not Published'}</span>
            </div>
          </div>
        `;
      }).join('');

      const rowsHtml = specs.map((sp) => {
        const am = byKey(sp.metal, sp.purity, 'AM');
        const pm = byKey(sp.metal, sp.purity, 'PM');
        const spotRow = byKey(sp.metal, sp.purity, 'SPOT');
        const ref = pm || am || spotRow;
        const perG = ref ? ratePerGramFromRow(ref) : null;
        const amVal = am ? scaleRateForUnit(am, selectedUnitKey) : null;
        const pmVal = pm ? scaleRateForUnit(pm, selectedUnitKey) : null;
        const unitSpot = spotRow && !am && !pm ? scaleRateForUnit(spotRow, selectedUnitKey) : null;
        const absDiff = ref && Number.isFinite(Number(ref.dailyDiff))
          ? (Number(ref.dailyDiff) / (ref.unit === '1kg' ? 1000 : 10)) * unitSpec.grams
          : null;
        const diffPct = ref && Number.isFinite(Number(ref.dailyDiffPct)) ? Number(ref.dailyDiffPct) : null;
        return `
          <tr>
            <td><strong>${esc(sp.label)}</strong> <small style="color:var(--muted);">(${esc(sp.sub)})</small></td>
            <td class="serif-num">${amVal !== null ? formatInr(amVal) : '<span style="color:var(--muted);">Not Published</span>'}</td>
            <td class="serif-num">${pmVal !== null ? formatInr(pmVal) : '<span style="color:var(--muted);">Not Published</span>'}</td>
            <td class="serif-num">${perG !== null ? `${formatInr(perG)}${unitSpot !== null ? `<br><small style="color:var(--muted);">${unitSpec.label}: ${formatInr(unitSpot)}</small>` : ''}` : '—'}</td>
            <td class="serif-num">${absDiff !== null ? (absDiff >= 0 ? `<span class="diff-up">+${formatInr(absDiff)}</span>` : `<span class="diff-down">-${formatInr(Math.abs(absDiff))}</span>`) : '—'}</td>
            <td class="serif-num">${diffPct !== null ? `<span class="${diffPct >= 0 ? 'diff-up' : 'diff-down'}">${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(2)}%</span>` : '—'}</td>
          </tr>
        `;
      }).join('');

      const pMount = document.getElementById('bullion-primary-cards');
      const tMount = document.getElementById('bullion-rates-tbody');
      const uNote = document.getElementById('bullion-table-unit-note');
      if (pMount) pMount.innerHTML = primaryHtml;
      if (tMount) tMount.innerHTML = rowsHtml;
      if (uNote) {
        uNote.textContent = isLoading
          ? `Unit: ${unitSpec.label} • Loading feed...`
          : `Showing AM/PM for ${unitSpec.label} • Comparison Date: ${shortRateDate || 'Unavailable'} (${data?.activeSession || 'N/A'})`;
      }
    };

    root.innerHTML = `
      <div id="bullion-status-slot"></div>
      <div id="bullion-holiday-slot"></div>

      <!-- SECTION 1: UNIT SWITCHER & 3 PRIMARY CARDS -->
      <section class="platform-card" style="margin-bottom:14px;">
        <div class="bullion-sec-head">
          <div>
            <h2 style="font-size:1.1rem; margin:0;">${isTe ? 'ప్రధాన ధరలు (Gold 999, Gold 916, Silver 999)' : 'Primary Bullion Snapshot'}</h2>
            <span class="bullion-meta-note" id="bullion-table-unit-note"></span>
          </div>
          <div class="unit-switch-bar" role="group" aria-label="Weight unit selector">
            ${Object.entries(UNIT_SPECS).map(([k, u]) => `
              <button type="button" class="platform-tab-btn ${selectedUnitKey === k ? 'active' : ''}" data-unit-key="${k}">${esc(isTe ? u.labelTe : k)}</button>
            `).join('')}
          </div>
        </div>

        <div class="bullion-primary-3" id="bullion-primary-cards"></div>

        <div class="data-table-wrap" style="margin-top:14px;">
          <table class="agro-table bullion-compare-table">
            <thead>
              <tr>
                <th>${isTe ? 'నాణ్యత (Purity)' : 'Purity'}</th>
                <th>${isTe ? 'AM రేటు' : 'AM Rate'}</th>
                <th>${isTe ? 'PM రేటు' : 'PM Rate'}</th>
                <th>${isTe ? 'గ్రాము ధర' : 'Rate per gram'}</th>
                <th>${isTe ? 'మార్పు (₹)' : 'Absolute change'}</th>
                <th>${isTe ? 'మార్పు (%)' : 'Percentage change'}</th>
              </tr>
            </thead>
            <tbody id="bullion-rates-tbody"></tbody>
          </table>
        </div>
      </section>

      <!-- SECTION 2: INTERACTIVE HISTORICAL CHART -->
      <section class="platform-card" style="margin-bottom:14px;">
        <div class="bullion-sec-head">
          <h2 style="font-size:1.05rem; margin:0;">${isTe ? 'చారిత్రక ధరల చార్ట్' : 'Historical Price Trend'}</h2>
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
            <label for="bh-metal">${isTe ? 'లోహం (Metal)' : 'Metal'}</label>
            <select id="bh-metal" class="select-control">
              <option value="gold" selected>${isTe ? 'బంగారం (₹ / 10g)' : 'Gold (₹ / 10g)'}</option>
              <option value="silver">${isTe ? 'వెండి (₹ / 1kg)' : 'Silver (₹ / 1kg)'}</option>
            </select>
          </div>
          <div class="form-group">
            <label for="bh-purity">${isTe ? 'నాణ్యత (Purity)' : 'Purity'}</label>
            <select id="bh-purity" class="select-control">
              <option value="999">999 (24K)</option>
              <option value="995">995 (24K)</option>
              <option value="916" selected>916 (22K BIS)</option>
              <option value="750">750 (18K)</option>
              <option value="585">585 (14K)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="bh-session">${isTe ? 'సెషన్ (AM / PM)' : 'Session'}</label>
            <select id="bh-session" class="select-control">
              <option value="ALL" selected>${isTe ? 'AM & PM రెండూ' : 'Both AM & PM'}</option>
              <option value="AM">${isTe ? 'AM ఉదయం' : 'AM Session'}</option>
              <option value="PM">${isTe ? 'PM సాయంత్రం' : 'PM Session'}</option>
            </select>
          </div>
        </div>

        <div id="bh-chart-container" style="margin-top:0.75rem;">Loading chart...</div>
      </section>

      <!-- SECTION 3: 2-COLUMN JEWELLERY ESTIMATOR -->
      <section class="platform-card" id="jc-section" style="margin-bottom:14px;">
        <div class="bullion-sec-head" style="margin-bottom:0.75rem;">
          <h2 style="font-size:1.1rem; margin:0;">${isTe ? 'ఆభరణాల బిల్లు కాలిక్యులేటర్' : 'Jewellery Price &amp; GST Calculator'}</h2>
          <span class="status-badge status-reference" id="jc-rate-source-badge">${isTe ? 'రేటు స్థితి' : 'Checking rate source'}</span>
        </div>

        <div class="jewellery-2col">
          <div class="jc-inputs-col">
            <div class="form-grid-3">
              <div class="form-group">
                <label for="jc-metal">${isTe ? 'లోహం' : 'Metal'}</label>
                <select id="jc-metal" class="select-control">
                  <option value="gold" selected>${isTe ? 'బంగారం (Gold)' : 'Gold'}</option>
                  <option value="silver">${isTe ? 'వెండి (Silver)' : 'Silver'}</option>
                </select>
              </div>
              <div class="form-group">
                <label for="jc-spec">${isTe ? 'నాణ్యత (Purity)' : 'Purity'}</label>
                <select id="jc-spec" class="select-control">
                  <option value="gold:999">Gold 999 (24K - per 10g)</option>
                  <option value="gold:995">Gold 995 (24K - per 10g)</option>
                  <option value="gold:916" selected>Gold 916 (22K BIS - per 10g)</option>
                  <option value="gold:750">Gold 750 (18K - per 10g)</option>
                  <option value="gold:585">Gold 585 (14K - per 10g)</option>
                  <option value="silver:999">Silver 999 (per 1kg)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="jc-session">${isTe ? 'రేటు మూలం / సెషన్' : 'Rate Source / Session'}</label>
                <select id="jc-session" class="select-control">
                  <option value="PM" ${data?.activeSession === 'PM' ? 'selected' : ''}>${isTe ? 'PM సెషన్' : 'PM Session'}</option>
                  <option value="AM" ${data?.activeSession === 'AM' ? 'selected' : ''}>${isTe ? 'AM సెషన్' : 'AM Session'}</option>
                  <option value="SPOT" ${data?.activeSession === 'SPOT' || !data?.activeSession ? 'selected' : ''}>${isTe ? 'స్పాట్ రిఫరెన్స్ (Spot)' : 'Live Intl. Spot Ref'}</option>
                  <option value="MANUAL">${isTe ? 'మాన్యువల్ ధర (Manual)' : 'Manual Rate Entry'}</option>
                </select>
              </div>
            </div>

            <div class="form-grid-2">
              <div class="form-group">
                <label for="jc-rate" id="jc-rate-label">${isTe ? 'రేటు (₹ / 10g)' : 'Rate (₹ per 10g)'}</label>
                <input type="number" id="jc-rate" class="form-control" min="0" step="0.01" placeholder="${isTe ? 'స్థానిక రేటు నమోదు చేయండి' : 'Enter rate (e.g. 146000)'}">
                <div class="preset-row" id="jc-rate-presets" style="display:none;">
                  <button type="button" class="preset-pill" id="btn-jc-use-ref">${isTe ? 'సూచన రేటు వాడు' : 'Use Indicative Reference Rate'}</button>
                </div>
              </div>
              <div class="form-group">
                <label for="jc-weight">${isTe ? 'బరువు (గ్రాములు)' : 'Weight (Grams)'}</label>
                <input type="number" id="jc-weight" class="form-control" value="10" min="0.01" step="0.01">
              </div>
            </div>

            <div class="form-grid-3">
              <div class="form-group">
                <label for="jc-making-mode">${isTe ? 'మేకింగ్ ఛార్జ్ రకం' : 'Making Charge Type'}</label>
                <select id="jc-making-mode" class="select-control">
                  <option value="per_g" selected>₹ / gram</option>
                  <option value="pct">% of Metal</option>
                  <option value="flat">Fixed Flat ₹</option>
                </select>
              </div>
              <div class="form-group">
                <label for="jc-making">${isTe ? 'మేకింగ్ ఛార్జీ' : 'Making Charge'}</label>
                <input type="number" id="jc-making" class="form-control" value="0" min="0" step="0.01">
              </div>
              <div class="form-group">
                <label for="jc-gst">${isTe ? 'వర్తించే GST (%)' : 'Applicable Tax (GST %)'}</label>
                <input type="number" id="jc-gst" class="form-control" value="${(global.AGRO_RATES_CONFIG?.gstSlabs?.jewelleryPct) ?? 3}" min="0" max="28" step="0.1">
              </div>
            </div>

            <div class="form-grid-3">
              <div class="form-group">
                <label for="jc-wastage">${isTe ? 'ఐచ్ఛిక తరుగు (%)' : 'Optional Wastage (%)'}</label>
                <input type="number" id="jc-wastage" class="form-control" value="0" min="0" max="50" step="0.1">
              </div>
              <div class="form-group">
                <label for="jc-stones">${isTe ? 'ఐచ్ఛిక రాళ్లు / హాల్‌మార్క్ (₹)' : 'Optional Stones / Hallmarking (₹)'}</label>
                <input type="number" id="jc-stones" class="form-control" value="0" min="0" step="1">
              </div>
              <div class="form-group">
                <label for="jc-exchange">${isTe ? 'పాత బంగారం మినహాయింపు (₹)' : 'Optional Exchange Credit (₹)'}</label>
                <input type="number" id="jc-exchange" class="form-control" value="0" min="0" step="1">
              </div>
            </div>

            <button type="button" class="btn-calc-large" id="btn-jc-calc">${isTe ? 'బిల్లు లెక్కించు' : 'Calculate Jewellery Estimate'}</button>
          </div>

          <div class="jc-results-col">
            <div id="jc-output"></div>
            <div class="indicative-disclaimer-box" style="margin-top:10px;">
              ${isTe ? 'ఇది అంచనా మాత్రమే. కొనుగోలు ముందు నగల వ్యాపారి వద్ద తుది బిల్లు &amp; BIS హాల్‌మార్క్ తనిఖీ చేయండి.' : 'Estimate only. Under Indian GST rules, 3% GST applies to gold/silver jewellery value + making charges (1.5% CGST + 1.5% SGST). Confirm final retail bill & BIS hallmarking.'}
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 4: INTEGRATED NON-DUPLICATE GOLD UTILITIES -->
      <section class="platform-card" id="bullion-utilities-panel">
        <div class="bullion-sec-head">
          <h2 style="font-size:1.05rem; margin:0;">${isTe ? 'అదనపు బంగారం టూల్స్' : 'Gold Conversion &amp; Comparison Utilities'}</h2>
          <div class="unit-switch-bar" role="tablist">
            <button type="button" class="platform-tab-btn active" data-gu-tab="purity">${isTe ? 'స్వచ్ఛత' : 'Purity Converter'}</button>
            <button type="button" class="platform-tab-btn" data-gu-tab="weight">${isTe ? 'బరువు' : 'Weight Converter'}</button>
            <button type="button" class="platform-tab-btn" data-gu-tab="compare">${isTe ? 'కూలీ పోలిక' : 'Making Charge Compare'}</button>
            <button type="button" class="platform-tab-btn" data-gu-tab="history">${isTe ? 'కొనుగోలు చరిత్ర' : 'Purchase History'}</button>
          </div>
        </div>

        <div id="gu-tab-purity" class="gu-tab-pane" style="margin-top:12px;">
          <div class="form-grid-3">
            <div class="form-group">
              <label for="gu-pur-wt">${isTe ? 'బరువు (గ్రాములు)' : 'Item Weight (Grams)'}</label>
              <input type="number" id="gu-pur-wt" class="form-control" value="10" min="0" step="0.01">
            </div>
            <div class="form-group">
              <label for="gu-pur-from">${isTe ? 'నాణ్యత (Karat / Fineness)' : 'Source Purity'}</label>
              <select id="gu-pur-from" class="select-control">
                <option value="0.916" selected>22K BIS (916 / 91.6%)</option>
                <option value="0.999">24K Pure (999 / 99.9%)</option>
                <option value="0.995">24K Standard (995 / 99.5%)</option>
                <option value="0.750">18K (750 / 75.0%)</option>
                <option value="0.585">14K (585 / 58.5%)</option>
              </select>
            </div>
            <div class="form-group">
              <label>${isTe ? 'స్వచ్ఛమైన 24K బరువు' : 'Pure Gold (24K 999) Content'}</label>
              <div class="form-control" id="gu-pur-out" style="display:flex; align-items:center; font-weight:700; background:var(--green-tint);">9.16 g (18K eq: 12.21 g)</div>
            </div>
          </div>
        </div>

        <div id="gu-tab-weight" class="gu-tab-pane" style="display:none; margin-top:12px;">
          <div class="form-grid-3">
            <div class="form-group">
              <label for="gu-wt-val">${isTe ? 'బరువు విలువ' : 'Weight Value'}</label>
              <input type="number" id="gu-wt-val" class="form-control" value="1" min="0" step="0.001">
            </div>
            <div class="form-group">
              <label for="gu-wt-unit">${isTe ? 'యూనిట్' : 'Unit'}</label>
              <select id="gu-wt-unit" class="select-control">
                <option value="8" selected>Savaran / Sovereign (8g)</option>
                <option value="11.6638">Tola (11.6638g)</option>
                <option value="1">Gram (1g)</option>
                <option value="10">10 Grams</option>
                <option value="31.1035">Troy Ounce (31.1035g)</option>
                <option value="1000">Kilogram (1,000g)</option>
              </select>
            </div>
            <div class="form-group">
              <label>${isTe ? 'సమాన కొలతలు' : 'Equivalents'}</label>
              <div class="form-control" id="gu-wt-out" style="height:auto; font-weight:600; background:var(--green-tint);">8.00 g • 0.686 Tola • 0.257 Troy Oz</div>
            </div>
          </div>
        </div>

        <div id="gu-tab-compare" class="gu-tab-pane" style="display:none; margin-top:12px;">
          <div class="form-grid-3">
            <div class="form-group">
              <label for="gu-cmp-metalval">${isTe ? 'బంగారం విలువ (₹)' : 'Base Gold Value (₹)'}</label>
              <input type="number" id="gu-cmp-metalval" class="form-control" value="100000" min="1">
            </div>
            <div class="form-group">
              <label for="gu-cmp-a">${isTe ? 'షాపు A మేకింగ్ (%)' : 'Jeweller A Making (%)'}</label>
              <input type="number" id="gu-cmp-a" class="form-control" value="8" min="0" step="0.1">
            </div>
            <div class="form-group">
              <label for="gu-cmp-b">${isTe ? 'షాపు B మేకింగ్ (%)' : 'Jeweller B Making (%)'}</label>
              <input type="number" id="gu-cmp-b" class="form-control" value="14" min="0" step="0.1">
            </div>
          </div>
          <div id="gu-cmp-out" class="weather-advisory-box" style="margin-top:8px;"></div>
        </div>

        <div id="gu-tab-history" class="gu-tab-pane" style="display:none; margin-top:12px;">
          <div id="gu-history-list"></div>
        </div>
      </section>
    `;

    renderStatusAndHoliday();
    renderPrimaryAndTable();

    document.querySelectorAll('[data-unit-key]').forEach((btn) => {
      btn.onclick = () => {
        selectedUnitKey = btn.getAttribute('data-unit-key') || '10g';
        document.querySelectorAll('[data-unit-key]').forEach((x) => x.classList.toggle('active', x === btn));
        renderStatusAndHoliday();
    renderPrimaryAndTable();
      };
    });

    // Historical Chart wiring + mobile-friendly tap/hover tooltip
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
          <option value="916" selected>916 (22K BIS)</option>
          <option value="750">750 (18K)</option>
          <option value="585">585 (14K)</option>
        `;
      }
      historyState.metal = metalEl.value;
      historyState.purity = purityEl.value;
      historyState.session = sessEl.value;
      const box = document.getElementById('bh-chart-container');
      box.innerHTML = '<p>Loading history...</p>';
      const hist = await fetchBullionHistory(historyState);
      if (typeof document === 'undefined') return;
      const boxAfter = document.getElementById('bh-chart-container');
      if (!boxAfter) return;
      boxAfter.innerHTML = renderHistoryChartSvg(
        hist.records || [],
        historyState.metal,
        historyState.purity,
        hist.source || data?.source || 'Benchmark Feed',
        historyState.range.toUpperCase()
      );
      const tooltipEl = document.getElementById('bh-chart-tooltip');
      boxAfter.querySelectorAll('.bh-chart-pt').forEach((pt) => {
        const showPt = () => {
          if (!tooltipEl) return;
          const dt = pt.getAttribute('data-pt-date');
          const ss = pt.getAttribute('data-pt-sess');
          const rt = Number(pt.getAttribute('data-pt-rate'));
          tooltipEl.innerHTML = `<strong>${esc(dt)} (${esc(ss)} Session):</strong> ${formatInr(rt)} (${esc(historyState.metal.toUpperCase())} ${esc(historyState.purity)})`;
        };
        pt.addEventListener('click', showPt);
        pt.addEventListener('mouseenter', showPt);
        pt.addEventListener('focus', showPt);
      });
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

    // Jewellery Calculator + Synchronized Provenance
    const INDICATIVE_REF_RATES = {
      'gold:999': 137620,
      'gold:995': 137070,
      'gold:916': 126150,
      'gold:750': 103220,
      'gold:585': 80500,
      'silver:999': 110000
    };

    let activeRateProvenance = resolvePayloadProvenance(data);

    const updateJcBadge = (state, detail = '') => {
      activeRateProvenance = state;
      const badge = document.getElementById('jc-rate-source-badge');
      if (!badge) return getProvenanceInfo(state, isTe, detail);
      const info = getProvenanceInfo(state, isTe, detail);
      badge.className = info.badgeCls;
      badge.textContent = `${info.icon} ${info.text}`;
      badge.setAttribute('data-provenance', state);
      return info;
    };

    const syncMetalToSpec = () => {
      const mEl = document.getElementById('jc-metal');
      const specEl = document.getElementById('jc-spec');
      if (mEl.value === 'silver' && !specEl.value.startsWith('silver:')) {
        specEl.value = 'silver:999';
      } else if (mEl.value === 'gold' && specEl.value.startsWith('silver:')) {
        specEl.value = 'gold:916';
      }
    };

    const syncSpecToMetal = () => {
      const mEl = document.getElementById('jc-metal');
      const specEl = document.getElementById('jc-spec');
      mEl.value = specEl.value.startsWith('silver:') ? 'silver' : 'gold';
    };

    const syncCalcRateFromFeed = (forceResetManual = false) => {
      const [metal, purity] = document.getElementById('jc-spec').value.split(':');
      const sessEl = document.getElementById('jc-session');
      const sess = sessEl.value;
      const rateInput = document.getElementById('jc-rate');
      const rateLbl = document.getElementById('jc-rate-label');
      const presetsWrap = document.getElementById('jc-rate-presets');

      rateLbl.textContent = metal === 'silver'
        ? (isTe ? 'రేటు (₹ / 1kg)' : 'Rate (₹ per 1kg)')
        : (isTe ? 'రేటు (₹ / 10g)' : 'Rate (₹ per 10g)');

      if (sess === 'MANUAL') {
        rateInput.dataset.userEdited = '1';
        if (presetsWrap) presetsWrap.style.display = 'flex';
        updateJcBadge('manual');
        computeJewellery();
        return;
      }

      if (forceResetManual) delete rateInput.dataset.userEdited;

      if (rateInput.dataset.userEdited === '1') {
        updateJcBadge('manual');
        computeJewellery();
        return;
      }

      const match = byKey(metal, purity, sess) || (sess === 'SPOT' ? null : byKey(metal, purity, 'SPOT'));
      if (match) {
        rateInput.value = effectiveRateValue(match) ?? match.rate;
        if (presetsWrap) presetsWrap.style.display = 'none';
        const curProv = resolvePayloadProvenance(data);
        const matchProv = match.provenance === 'indicative' || match.session === 'SPOT'
          ? 'indicative'
          : (curProv === 'cached' ? 'cached' : 'published');
        updateJcBadge(matchProv, `${match.session} • ${match.rateDate}`);
      } else {
        const cachedData = safeStorageGet(LATEST_CACHE_KEY);
        const cachedMatch = (cachedData?.rates || []).find((r) => r.metal === metal && r.purity === purity && r.session === sess) ||
          (cachedData?.rates || []).find((r) => r.metal === metal && r.purity === purity);
        if (cachedMatch && Number(cachedMatch.rate) > 0) {
          rateInput.value = effectiveRateValue(cachedMatch) ?? cachedMatch.rate;
          if (presetsWrap) presetsWrap.style.display = 'none';
          updateJcBadge('cached', cachedMatch.rateDate || 'saved');
        } else {
          rateInput.value = INDICATIVE_REF_RATES[`${metal}:${purity}`] || '';
          if (presetsWrap) presetsWrap.style.display = 'flex';
          const loadingNow = resolvePayloadProvenance(data) === 'loading';
          updateJcBadge('indicative', loadingNow ? 'Indicative ref (editable)' : `${sess} feed unavailable`);
        }
      }
      computeJewellery();
    };

    const renderPurchaseHistoryList = () => {
      const box = document.getElementById('gu-history-list');
      if (!box) return;
      const items = safeStorageGet(PURCHASE_HISTORY_KEY) || [];
      if (!Array.isArray(items) || items.length === 0) {
        box.innerHTML = `<p style="color:var(--muted); margin:0;">${isTe ? 'ఇంకా కొనుగోలు రికార్డులు సేవ్ కాలేదు. కాలిక్యులేటర్‌లో Save నొక్కండి.' : 'No saved jewellery estimates yet. Use "Save" in the Jewellery Calculator above to record one on this device.'}</p>`;
        return;
      }
      box.innerHTML = `
        <div class="data-table-wrap">
          <table class="agro-table">
            <thead><tr><th>Date</th><th>Item</th><th>Weight</th><th>Provenance</th><th>Total</th><th></th></tr></thead>
            <tbody>
              ${items.map((it, idx) => `
                <tr>
                  <td>${esc(String(it.savedAt || '').slice(0, 10))}</td>
                  <td>${esc(it.label)}</td>
                  <td>${esc(it.weight)}g</td>
                  <td>${esc(it.provenance)}</td>
                  <td class="serif-num"><strong>${formatInr(it.total)}</strong></td>
                  <td><button type="button" class="btn-export-pill" data-del-gp="${idx}" style="padding:2px 8px;">✕</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      box.querySelectorAll('[data-del-gp]').forEach((b) => {
        b.onclick = () => {
          const i = Number(b.getAttribute('data-del-gp'));
          const cur = safeStorageGet(PURCHASE_HISTORY_KEY) || [];
          cur.splice(i, 1);
          safeStorageSet(PURCHASE_HISTORY_KEY, cur);
          renderPurchaseHistoryList();
        };
      });
    };

    const computeJewellery = () => {
      const [metal, purity] = document.getElementById('jc-spec').value.split(':');
      const sess = document.getElementById('jc-session').value;
      const rateEl = document.getElementById('jc-rate');
      const rate = parseFloat(rateEl.value);
      const weight = parseFloat(document.getElementById('jc-weight').value);
      const makingVal = Math.max(0, parseFloat(document.getElementById('jc-making').value) || 0);
      const makingMode = document.getElementById('jc-making-mode').value;
      const wastagePct = Math.max(0, parseFloat(document.getElementById('jc-wastage')?.value) || 0);
      const stonesAmt = Math.max(0, parseFloat(document.getElementById('jc-stones')?.value) || 0);
      const gstPct = Math.max(0, parseFloat(document.getElementById('jc-gst').value) || 0);
      const exchangeAmt = Math.max(0, parseFloat(document.getElementById('jc-exchange')?.value) || 0);
      const out = document.getElementById('jc-output');

      if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(weight) || weight <= 0) {
        out.innerHTML = `<div class="bullion-alert-box">Enter a valid positive rate and weight in grams to calculate your jewellery estimate.</div>`;
        return;
      }

      const feedMatch = byKey(metal, purity, sess) || byKey(metal, purity, 'SPOT');
      const isExactFeedMatch = Boolean(feedMatch) && Math.abs(Number(feedMatch.rate) - rate) < 0.01 && rateEl.dataset.userEdited !== '1';
      let currentProv = activeRateProvenance;
      if (rateEl.dataset.userEdited === '1' || sess === 'MANUAL') {
        currentProv = 'manual';
        updateJcBadge('manual');
      } else if (isExactFeedMatch) {
        currentProv = (feedMatch.provenance === 'indicative' || feedMatch.session === 'SPOT')
          ? 'indicative'
          : (resolvePayloadProvenance(data) === 'cached' ? 'cached' : 'published');
      }
      const provLabel = getProvenanceInfo(currentProv, isTe).label;

      const ratePerGram = metal === 'silver' ? rate / 1000 : rate / 10;
      const baseValue = ratePerGram * weight;
      const makingCharges = makingMode === 'pct'
        ? baseValue * (makingVal / 100)
        : makingMode === 'flat'
          ? makingVal
          : makingVal * weight;
      const wastageCost = baseValue * (wastagePct / 100);
      const additionalCharges = wastageCost + stonesAmt;
      const taxableSubtotal = baseValue + makingCharges + additionalCharges;
      const totalTax = taxableSubtotal * (gstPct / 100);
      const cgst = totalTax / 2;
      const sgst = totalTax / 2;
      const finalAmount = Math.max(0, taxableSubtotal + totalTax - exchangeAmt);

      out.innerHTML = `
        <div class="res-hero-box bullion-dark-hero">
          <div class="res-hero-main">${formatInr(finalAmount)}</div>
          <div class="res-hero-sub">${esc((PURITY_LABELS[metal] || {})[purity] || purity)} • ${weight}g • ${esc(provLabel)}</div>
        </div>
        <div class="breakdown-table-card">
          <div class="breakdown-table-row"><span class="breakdown-row-label">Rate per Gram</span><span class="breakdown-row-val">${formatInr(ratePerGram)} / g</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">Metal Value (${weight}g)</span><span class="breakdown-row-val">${formatInr(baseValue)}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">Making Charges</span><span class="breakdown-row-val">${formatInr(makingCharges)}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">Additional Charges (Wastage + Stones)</span><span class="breakdown-row-val">${formatInr(additionalCharges)}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">CGST (${(gstPct / 2).toFixed(2)}%) + SGST (${(gstPct / 2).toFixed(2)}%)</span><span class="breakdown-row-val">${formatInr(cgst)} + ${formatInr(sgst)} = ${formatInr(totalTax)}</span></div>
          ${exchangeAmt > 0 ? `<div class="breakdown-table-row"><span class="breakdown-row-label">Exchange Adjustment</span><span class="breakdown-row-val diff-down">-${formatInr(exchangeAmt)}</span></div>` : ''}
          <div class="breakdown-table-row"><span class="breakdown-row-label"><strong>Estimated Total</strong></span><span class="breakdown-row-val" style="color:#087F5B;"><strong>${formatInr(finalAmount)}</strong></span></div>
        </div>
        <div class="result-export-bar">
          <button type="button" class="btn-export-pill" id="jc-save">Save</button>
          <button type="button" class="btn-export-pill" id="jc-pdf">PDF</button>
          <button type="button" class="btn-export-pill" id="jc-xls">Excel</button>
          <button type="button" class="btn-export-pill" id="jc-wa">WhatsApp</button>
        </div>
      `;

      document.getElementById('jc-save').onclick = () => {
        const list = safeStorageGet(PURCHASE_HISTORY_KEY) || [];
        list.unshift({
          savedAt: new Date().toISOString(),
          label: (PURITY_LABELS[metal] || {})[purity] || `${metal} ${purity}`,
          weight,
          ratePerGram,
          provenance: provLabel,
          total: Math.round(finalAmount * 100) / 100
        });
        safeStorageSet(PURCHASE_HISTORY_KEY, list.slice(0, 30));
        try {
          const hist = safeStorageGet('omni_history') || [];
          hist.unshift({
            title: `Jewellery Estimate (${metal.toUpperCase()} ${purity}, ${weight}g • ${provLabel})`,
            result: formatInr(finalAmount),
            time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
          });
          safeStorageSet('omni_history', hist.slice(0, 40));
        } catch {}
        renderPurchaseHistoryList();
        const btn = document.getElementById('jc-save');
        if (btn) btn.textContent = '✓ Saved';
      };

      document.getElementById('jc-pdf').onclick = () => {
        const blob = global.AgroExports?.buildPdfBlob(
          'AgroCalc Jewellery Estimate',
          `${metal.toUpperCase()} ${purity} (${provLabel}) | Weight: ${weight}g`,
          [{
            heading: 'Estimate Breakdown',
            rows: [
              ['Rate Source', provLabel],
              ['Rate per Gram', `Rs.${ratePerGram.toFixed(2)}`],
              ['Metal Value', `Rs.${baseValue.toFixed(2)}`],
              ['Making Charges', `Rs.${makingCharges.toFixed(2)}`],
              ['Additional Charges', `Rs.${additionalCharges.toFixed(2)}`],
              [`CGST + SGST (${gstPct}%)`, `Rs.${totalTax.toFixed(2)}`],
              ['Exchange Adjustment', `-Rs.${exchangeAmt.toFixed(2)}`],
              ['Estimated Total', `Rs.${finalAmount.toFixed(2)}`]
            ]
          }]
        );
        if (blob) global.AgroExports.triggerDownload(blob, `agrocalc_jewellery_${metal}_${purity}.pdf`);
      };

      document.getElementById('jc-xls').onclick = () => {
        const blob = global.AgroExports?.buildExcelBlob(
          'JewelleryEstimate',
          ['Item', 'Value'],
          [
            ['Metal & Purity', `${metal} ${purity}`],
            ['Session', sess],
            ['Rate Source', provLabel],
            ['Weight (g)', weight],
            ['Rate per Gram', Number(ratePerGram.toFixed(2))],
            ['Metal Value', Number(baseValue.toFixed(2))],
            ['Making Charges', Number(makingCharges.toFixed(2))],
            ['Additional Charges', Number(additionalCharges.toFixed(2))],
            ['CGST + SGST', Number(totalTax.toFixed(2))],
            ['Exchange Credit', Number(exchangeAmt.toFixed(2))],
            ['Estimated Total', Number(finalAmount.toFixed(2))]
          ]
        );
        if (blob) global.AgroExports.triggerDownload(blob, `agrocalc_jewellery_${metal}_${purity}.xls`);
      };

      document.getElementById('jc-wa').onclick = () => {
        const txt = `AgroCalc Jewellery Estimate (${metal.toUpperCase()} ${purity} • ${provLabel}):\nWeight: ${weight}g | Rate/g: ${formatInr(ratePerGram)}\nMetal: ${formatInr(baseValue)} | Making: ${formatInr(makingCharges)} | Addl: ${formatInr(additionalCharges)} | Tax (${gstPct}%): ${formatInr(totalTax)}${exchangeAmt > 0 ? ` | Exchange: -${formatInr(exchangeAmt)}` : ''}\nTotal Estimate: ${formatInr(finalAmount)}`;
        if (global.AgroLegacy?.shareWhatsApp) global.AgroLegacy.shareWhatsApp(txt);
        else window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
      };
    };

    document.getElementById('jc-metal').onchange = () => {
      syncMetalToSpec();
      syncCalcRateFromFeed(true);
    };
    document.getElementById('jc-spec').onchange = () => {
      syncSpecToMetal();
      syncCalcRateFromFeed(true);
    };
    document.getElementById('jc-session').onchange = (e) => {
      if (e?.target) e.target.dataset.userEdited = '1';
      syncCalcRateFromFeed(true);
    };
    document.getElementById('btn-jc-calc').onclick = computeJewellery;
    document.getElementById('btn-jc-use-ref')?.addEventListener('click', () => {
      const spec = document.getElementById('jc-spec').value;
      const rateEl = document.getElementById('jc-rate');
      if (rateEl) {
        rateEl.value = INDICATIVE_REF_RATES[spec] || 126150;
        delete rateEl.dataset.userEdited;
        updateJcBadge('indicative', 'reference fallback');
        computeJewellery();
      }
    });
    document.getElementById('jc-rate').addEventListener('input', (e) => {
      e.target.dataset.userEdited = '1';
      updateJcBadge('manual');
      computeJewellery();
    });
    ['jc-weight', 'jc-making', 'jc-making-mode', 'jc-wastage', 'jc-stones', 'jc-gst', 'jc-exchange'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', computeJewellery);
      el.addEventListener('change', computeJewellery);
    });
    syncSpecToMetal();
    syncCalcRateFromFeed(true);

    // Wire Non-Duplicate Gold Utilities Tabs
    document.querySelectorAll('[data-gu-tab]').forEach((tabBtn) => {
      tabBtn.onclick = () => {
        const key = tabBtn.getAttribute('data-gu-tab');
        document.querySelectorAll('[data-gu-tab]').forEach((b) => b.classList.toggle('active', b === tabBtn));
        document.querySelectorAll('.gu-tab-pane').forEach((pane) => {
          pane.style.display = pane.id === `gu-tab-${key}` ? 'block' : 'none';
        });
      };
    });

    const updatePurityConv = () => {
      const wt = Math.max(0, parseFloat(document.getElementById('gu-pur-wt')?.value) || 0);
      const frac = parseFloat(document.getElementById('gu-pur-from')?.value) || 0.916;
      const pureG = wt * frac;
      const eq18 = pureG / 0.75;
      const el = document.getElementById('gu-pur-out');
      if (el) el.textContent = `${pureG.toFixed(2)} g pure (18K eq: ${eq18.toFixed(2)} g)`;
    };
    document.getElementById('gu-pur-wt')?.addEventListener('input', updatePurityConv);
    document.getElementById('gu-pur-from')?.addEventListener('change', updatePurityConv);

    const updateWtConv = () => {
      const val = Math.max(0, parseFloat(document.getElementById('gu-wt-val')?.value) || 0);
      const factor = parseFloat(document.getElementById('gu-wt-unit')?.value) || 1;
      const grams = val * factor;
      const savaran = grams / 8;
      const tola = grams / 11.6638;
      const troyOz = grams / 31.1035;
      const el = document.getElementById('gu-wt-out');
      if (el) el.textContent = `${grams.toFixed(2)} g • ${savaran.toFixed(3)} Savaran • ${tola.toFixed(3)} Tola • ${troyOz.toFixed(3)} Troy Oz`;
    };
    document.getElementById('gu-wt-val')?.addEventListener('input', updateWtConv);
    document.getElementById('gu-wt-unit')?.addEventListener('change', updateWtConv);

    const updateMakingCmp = () => {
      const metalVal = Math.max(0, parseFloat(document.getElementById('gu-cmp-metalval')?.value) || 0);
      const pctA = Math.max(0, parseFloat(document.getElementById('gu-cmp-a')?.value) || 0);
      const pctB = Math.max(0, parseFloat(document.getElementById('gu-cmp-b')?.value) || 0);
      const totA = (metalVal * (1 + pctA / 100)) * 1.03;
      const totB = (metalVal * (1 + pctB / 100)) * 1.03;
      const savings = Math.abs(totA - totB);
      const cheaper = totA <= totB ? 'Jeweller A' : 'Jeweller B';
      const el = document.getElementById('gu-cmp-out');
      if (el) {
        el.innerHTML = `<strong>Jeweller A (${pctA}% + 3% GST):</strong> ${formatInr(totA)} &nbsp;|&nbsp; <strong>Jeweller B (${pctB}% + 3% GST):</strong> ${formatInr(totB)} &nbsp;|&nbsp; <strong>Difference:</strong> ${cheaper} saves ${formatInr(savings)}`;
      }
    };
    ['gu-cmp-metalval', 'gu-cmp-a', 'gu-cmp-b'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateMakingCmp);
    });
    updatePurityConv();
    updateWtConv();
    updateMakingCmp();
    renderPurchaseHistoryList();
    global.AgroCore?.ensureAccessibleForms?.(root);

    // Resolve live bullion feed in background without blocking calculator or initial DOM
    try {
      const liveData = await Promise.race([
        fetchLatestBullion(),
        new Promise((resolve) => setTimeout(() => resolve({
          ok: false,
          status: 'timeout',
          provenance: 'unavailable',
          rates: [],
          message: isTe ? 'ధరల ఫీడ్ సమయం ముగిసింది. క్రింది కాలిక్యులేటర్‌లో మాన్యువల్ ధర నమోదు చేయండి.' : 'Live rate feed timed out. Enter a manual rate in the Jewellery Calculator below.'
        }), 5500))
      ]);
      if (initSeq !== global.__agroBullionInitSeq || !document.getElementById('bullion-status-slot')) return;
      data = (liveData && typeof liveData === 'object')
        ? liveData
        : { ok: false, status: 'unavailable', provenance: 'unavailable', rates: [] };
      renderStatusAndHoliday();
      renderPrimaryAndTable();
      const sessElAfter = document.getElementById('jc-session');
      if (sessElAfter && sessElAfter.dataset.userEdited !== '1' && data?.activeSession) {
        if (Array.from(sessElAfter.options).some((o) => o.value === data.activeSession)) {
          sessElAfter.value = data.activeSession;
        }
      }
      const rateEl = document.getElementById('jc-rate');
      if (rateEl && rateEl.dataset.userEdited !== '1') {
        syncCalcRateFromFeed(false);
      }
    } catch (_) {
      if (initSeq !== global.__agroBullionInitSeq || !document.getElementById('bullion-status-slot')) return;
      data = {
        ok: false,
        status: 'unavailable',
        provenance: 'unavailable',
        rates: [],
        message: isTe ? 'ధరల ఫీడ్ అందుబాటులో లేదు. మాన్యువల్ కాలిక్యులేటర్ పనిచేస్తుంది.' : 'Rate feed unavailable. Manual Jewellery Calculator works offline.'
      };
      renderStatusAndHoliday();
      renderPrimaryAndTable();
    }
  }

  global.AgroBullion = {
    fetchLatestBullion,
    fetchBullionHistory,
    renderHomepageBullionCard,
    initBullionPage,
    formatInr,
    getProvenanceInfo,
    PURITY_LABELS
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
