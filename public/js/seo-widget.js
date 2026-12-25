/**
 * AgroCalc 3.0 — Shared Standalone SEO Calculator Widget Engine
 * Eliminates duplicate inline script/UI boilerplate across standalone landing pages.
 */
(function (global) {
  'use strict';

  function fmtInr(n) {
    return '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
  }

  function fmtNum(n, d = 2) {
    return (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: d });
  }

  const COMPUTERS = {
    'vaddi-calculator': (v) => {
      const p = Math.max(0, v.p), r = Math.max(0, v.r), m = Math.max(0, v.m), d = Math.max(0, v.d);
      const monthly = p * (r / 100);
      const interest = monthly * m + (monthly / 30) * d;
      return {
        main: fmtInr(p + interest),
        sub: 'Total Payable (Principal + Interest)',
        rows: [
          ['Monthly Interest', fmtInr(monthly)],
          ['Total Interest', fmtInr(interest)],
          ['Effective Annual Rate (APR)', (r * 12).toFixed(1) + '% p.a.']
        ]
      };
    },
    'gunta-to-gajam': (v) => {
      const gn = Math.max(0, v.gn), rate = Math.max(0, v.rate);
      const gajam = gn * 121, acres = gn / 40, cents = acres * 100, sqft = gajam * 9;
      return {
        main: fmtNum(gajam, 2) + ' Gajalu',
        sub: gn + ' Guntas in Telangana Sq. Yards',
        rows: [
          ['Acres', acres.toFixed(4) + ' Ac'],
          ['Cents', cents.toFixed(2) + ' Cents'],
          ['Square Feet', fmtNum(sqft, 1) + ' Sq. Ft'],
          ['Estimated Land Value', fmtInr(gn * rate)]
        ]
      };
    },
    'acre-to-gunta': (v) => {
      const ac = Math.max(0, v.ac), rate = Math.max(0, v.rate);
      return {
        main: fmtNum(ac * 40, 2) + ' Guntas',
        sub: ac + ' Acres Equivalent',
        rows: [
          ['Gajalu (Sq. Yards)', fmtNum(ac * 4840, 2) + ' Sq. Yd'],
          ['Cents', fmtNum(ac * 100, 2) + ' Cents'],
          ['Hectares', (ac * 0.404686).toFixed(4) + ' Ha'],
          ['Total Value', fmtInr(ac * rate)]
        ]
      };
    },
    'paddy-calculator': (v) => {
      const gross = Math.max(0, v.bags) * Math.max(0, v.wt);
      const tare = Math.max(0, v.bags) * (Math.max(0, v.tare) / 1000);
      const postTare = Math.max(0, gross - tare);
      const cutPct = Math.max(0, v.moist - 17);
      const netKg = Math.max(0, postTare * (1 - cutPct / 100));
      const qtl = netKg / 100;
      return {
        main: fmtInr(qtl * Math.max(0, v.msp)),
        sub: qtl.toFixed(2) + ' Net Quintals Paddy Revenue',
        rows: [
          ['Net Weight (kg)', fmtNum(netKg, 1) + ' kg'],
          ['Gunny Tare Deducted', fmtNum(tare, 1) + ' kg'],
          ['Milled Rice Output (67%)', (qtl * 0.67).toFixed(2) + ' Qtl']
        ]
      };
    },
    'mirchi-kaata': (v) => {
      const tare = Math.max(0, v.bags) * Math.max(0, v.tare);
      const netKg = Math.max(0, Math.max(0, v.gross) - tare - Math.max(0, v.bags) * Math.max(0, v.kat));
      const qtl = netKg / 100;
      const rev = qtl * Math.max(0, v.rate);
      const ded = rev * (Math.max(0, v.comm) / 100) + Math.max(0, v.bags) * Math.max(0, v.hamali);
      return {
        main: fmtInr(Math.max(0, rev - ded)),
        sub: qtl.toFixed(2) + ' Net Quintals Chilli Payout',
        rows: [
          ['Gross Sale Value', fmtInr(rev)],
          ['Tare & Moisture Weight Cut', fmtNum(Math.max(0, v.gross) - netKg, 1) + ' kg'],
          ['Commission + Hamali', fmtInr(ded)]
        ]
      };
    },
    'meter-vaddi': (v) => {
      const given = Math.max(0, v.given), daily = Math.max(0, v.daily), days = Math.max(1, v.days);
      const totRepaid = daily * days;
      const intPaid = Math.max(0, totRepaid - given);
      const apr = given > 0 ? ((intPaid / given) * (365 / (days / 2)) * 100) : 0;
      return {
        main: fmtInr(intPaid) + ' Extra Paid',
        sub: 'Total Repaid: ' + fmtInr(totRepaid) + ' on ' + fmtInr(given),
        rows: [
          ['Total Repayment', fmtInr(totRepaid)],
          ['Interest Cost (%)', given > 0 ? ((intPaid / given) * 100).toFixed(1) + '%' : '0%'],
          ['Approx Effective APR', apr.toFixed(0) + '% p.a.']
        ]
      };
    },
    'fertilizer-calculator': (v) => {
      const totAc = Math.max(0, v.ac) + Math.min(39, Math.max(0, v.gn)) / 40;
      const urea = totAc * Math.max(0, v.uRate), dap = totAc * Math.max(0, v.dRate), mop = totAc * Math.max(0, v.mRate);
      return {
        main: fmtNum(urea + dap + mop, 1) + ' Total Bags',
        sub: totAc.toFixed(2) + ' Acres Total Dosage',
        rows: [
          ['Urea (45kg Bags)', urea.toFixed(1) + ' Bags'],
          ['DAP (50kg Bags)', dap.toFixed(1) + ' Bags'],
          ['MOP Potash (50kg Bags)', mop.toFixed(1) + ' Bags'],
          ['Estimated Input Cost', fmtInr(urea * 266.5 + dap * 1350 + mop * 1700)]
        ]
      };
    },
    'gold-calculator': (v) => {
      const wt = Math.max(0, v.wt);
      const rGram = Math.max(0, v.rate10) / 10;
      const effWt = wt * (1 + Math.max(0, v.va) / 100);
      const metal = effWt * rGram;
      const mc = wt * Math.max(0, v.mk);
      const sub = metal + mc;
      const gst = sub * (Math.max(0, v.gst) / 100);
      return {
        main: fmtInr(sub + gst),
        sub: 'Final Jewellery Estimate (Incl. GST)',
        rows: [
          ['Gold Value (with Wastage)', fmtInr(metal)],
          ['Making Charges', fmtInr(mc)],
          ['GST Tax', fmtInr(gst)]
        ]
      };
    },
    'land-partition': (v) => {
      const totGn = Math.max(0, v.ac) * 40 + Math.max(0, v.gn);
      const netGn = totGn * (1 - Math.min(50, Math.max(0, v.road)) / 100);
      const shares = Math.max(1, Math.round(v.heirs));
      const perGn = netGn / shares;
      const acPart = Math.floor(perGn / 40);
      const gnPart = perGn - acPart * 40;
      return {
        main: acPart + ' Ac ' + gnPart.toFixed(2) + ' Gn',
        sub: 'Each Heir Share (' + shares + ' Equal Shares)',
        rows: [
          ['Guntas per Share', perGn.toFixed(2) + ' Guntas'],
          ['Gajalu per Share', fmtNum(perGn * 121, 1) + ' Sq. Yds'],
          ['Total Net Land', (netGn / 40).toFixed(2) + ' Acres']
        ]
      };
    },
    'loan-emi-calculator': (v) => {
      const p = Math.max(0, v.p), r = Math.max(0, v.r), n = Math.max(1, Math.round(v.y * 12));
      const i = r / 1200;
      const emi = i === 0 ? p / n : (p * i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1);
      const total = emi * n;
      return {
        main: fmtInr(emi) + '/mo',
        sub: 'Monthly EMI (' + n + ' Months @ ' + r + '% p.a.)',
        rows: [
          ['Loan Principal', fmtInr(p)],
          ['Total Interest Payable', fmtInr(Math.max(0, total - p))],
          ['Total Repayment', fmtInr(total)]
        ]
      };
    },
    'paddy-yield-calculator': (v) => COMPUTERS['paddy-calculator'](v),
    'mandi-prices': (v) => {
      const qtl = Math.max(0, v.qtl), rate = Math.max(0, v.rate), costs = Math.max(0, v.trans) + qtl * Math.max(0, v.hamali);
      const gross = qtl * rate;
      const net = Math.max(0, gross - costs);
      return {
        main: fmtInr(net),
        sub: qtl + ' Qtl Net Mandi Payout (After Costs)',
        rows: [
          ['Gross Sale Value', fmtInr(gross)],
          ['Transport + Hamali Costs', fmtInr(costs)],
          ['Net Realization / Qtl', qtl > 0 ? fmtInr(net / qtl) : '₹0']
        ]
      };
    },
    'village-weather': (v) => {
      const area = Math.max(0, v.ac), rain = Math.max(0, v.rain), wind = Math.max(0, v.wind);
      const litersPerAc = rain * 4046.86;
      const sprayOk = wind < 20 && rain < 2;
      return {
        main: fmtNum(area * litersPerAc, 0) + ' Litres',
        sub: rain + 'mm Rainfall Harvested Across ' + area + ' Acres',
        rows: [
          ['Spray Window', sprayOk ? 'Favourable (<20 km/h wind, dry)' : 'Delay Spray (High wind/rain)'],
          ['Water per Acre', fmtNum(litersPerAc, 0) + ' L/Acre'],
          ['Advisory', rain >= 35 ? 'Open field drainage channels' : 'Check 7-day village forecast in app']
        ]
      };
    },
    'te/vaddi-calculator': (v) => {
      const p = Math.max(0, v.p), r = Math.max(0, v.r), m = Math.max(0, v.m), d = Math.max(0, v.d);
      const monthly = p * (r / 100);
      const interest = monthly * m + (monthly / 30) * d;
      return {
        main: fmtInr(p + interest),
        sub: 'మొత్తం చెల్లించాల్సిన సొమ్ము (అసలు + వడ్డీ)',
        rows: [
          ['నెలవారీ వడ్డీ', fmtInr(monthly)],
          ['మొత్తం వడ్డీ', fmtInr(interest)],
          ['వార్షిక వడ్డీ రేటు (APR)', (r * 12).toFixed(1) + '% సం.']
        ]
      };
    }
  };

  function initSeoChrome(slug, toolId) {
    const isTePage = document.documentElement?.lang === 'te' || slug.startsWith('te/');
    const hdr = document.getElementById('seo-header');
    if (hdr && !hdr.hasChildNodes()) {
      const openHref = (toolId === 'weather' || toolId === 'mandi')
        ? `/?view=${encodeURIComponent(toolId)}`
        : `/?tool=${encodeURIComponent((toolId || 'calc').replace(/^tool-/, ''))}`;
      const teToggleLink = document.querySelector('link[rel="alternate"][hreflang="te-IN"]')?.getAttribute('href');
      const enToggleLink = document.querySelector('link[rel="alternate"][hreflang="en-IN"]')?.getAttribute('href');
      let langLink = '';
      if (isTePage && enToggleLink) {
        const pathOnly = enToggleLink.replace(/^https?:\/\/[^/]+/, '') || '/';
        langLink = `<a href="${pathOnly}" class="lang-switch-btn" style="text-decoration:none;">English</a>`;
      } else if (!isTePage && teToggleLink) {
        const pathOnly = teToggleLink.replace(/^https?:\/\/[^/]+/, '') || '/';
        langLink = `<a href="${pathOnly}" class="lang-switch-btn" style="text-decoration:none;">తెలుగు</a>`;
      }
      hdr.innerHTML = `<div class="header-main-bar">
        <a href="/" class="brand" style="text-decoration:none; color:inherit;">
          <img src="/icons/logo-sm.png" width="32" height="32" class="brand-logo-img" alt="AgroCalc Logo">
          <div class="brand-text-wrap"><span class="brand-title">AgroCalc</span><span class="brand-subtitle">${isTePage ? 'రైతు లెక్కలు ఇక చాలా సులభం' : 'Every Calculation. Every Farmer. Every Day.'}</span></div>
        </a>
        <div class="header-actions">
          ${langLink}
          <a href="/gold-silver-rates" class="lang-switch-btn" style="text-decoration:none;">${isTePage ? 'బంగారం & వెండి' : 'Gold & Silver'}</a>
          <a href="${openHref}" class="rates-cta-btn">${isTePage ? 'పూర్తి యాప్ →' : 'Full App →'}</a>
        </div>
      </div>`;
    }
    const relRow = document.getElementById('seo-related-links');
    if (relRow && relRow.children.length <= 2) {
      const links = Object.keys(COMPUTERS)
        .filter((s) => s !== slug && !s.startsWith('te/'))
        .map((s) => `<a href="/${s}" class="cat-filter-chip">${s.replace(/-/g, ' ')}</a>`)
        .join('');
      relRow.insertAdjacentHTML('beforeend', `<a href="/gold-silver-rates" class="cat-filter-chip">Gold &amp; Silver Rates</a>${links}`);
    }
    const ftr = document.getElementById('seo-footer');
    if (ftr && !ftr.hasChildNodes()) {
      ftr.innerHTML = '<div class="footer-note-text">AgroCalc • Every Calculation. Every Farmer. Every Day. • <a href="/calculators">Directory</a> • <a href="/news">News</a> • <a href="/about">About</a> • <a href="/data-sources">Data Sources</a> • <a href="/privacy-policy">Privacy</a></div>';
    }
  }

  function mountStandaloneToolHost(toolId) {
    const mountEl = document.getElementById('seo-app-mount');
    if (!mountEl || !toolId) return false;
    const isTe = document.documentElement?.lang === 'te';
    if (global.AgroLazy?.needsForTool?.(toolId)) {
      mountEl.innerHTML = `<div class="tool-detail-card"><p class="text-muted">${isTe ? '⏳ లోడ్ అవుతోంది...' : '⏳ Loading calculator...'}</p></div>`;
      global.AgroLazy.ensureForTool(toolId).then(() => mountStandaloneToolHost(toolId)).catch(() => {});
      return true;
    }
    if (global.STATE) global.STATE.lang = isTe ? 'te' : 'en';
    const dummyBadge = document.createElement('span');
    let rendered = false;
    global.__agroSkipHistorySave = true;
    try {
      if (toolId === 'tool-price-compare' && global.AgroPriceCompare?.renderPriceCompare) {
        global.AgroPriceCompare.renderPriceCompare(mountEl);
        rendered = true;
      } else if (global.AgroExtraTools?.renderById && global.AgroExtraTools.renderById(toolId, mountEl, isTe)) {
        rendered = true;
      } else if (typeof global.renderToolContent === 'function') {
        global.renderToolContent(toolId, mountEl, dummyBadge);
        rendered = true;
      }
      if (rendered) {
        global.AgroCore?.enhanceOpenedTool?.(toolId, mountEl);
        global.AgroShell?.wrapToolIntoTwoPanel?.(toolId, mountEl);
        const hdr = mountEl.querySelector('.tool-detail-header h3');
        if (hdr) hdr.style.display = 'none'; // H1 is already rendered above
      }
    } catch {}
    finally {
      global.__agroSkipHistorySave = false;
    }
    return rendered;
  }

  function initSeoPage() {
    if (typeof document === 'undefined') return;
    const slug = document.body?.getAttribute('data-seo-slug') || '';
    const toolId = document.body?.getAttribute('data-seo-tool') || 'calc';
    initSeoChrome(slug, toolId);

    try {
      const t = localStorage.getItem('agrocalc_theme_mode') || localStorage.getItem('omni_theme') || 'light';
      const c = localStorage.getItem('omni_color_theme') || 'emerald';
      document.documentElement.setAttribute('data-theme', t);
      document.documentElement.setAttribute('data-color-theme', c);
      document.body.classList.toggle('dark-theme', t === 'dark' || t === 'amoled');
    } catch {}

    const compute = COMPUTERS[slug];
    if (compute) {
      const inputs = Array.from(document.querySelectorAll('input[id^="seo-"]'));
      const update = () => {
        const values = {};
        for (const el of inputs) {
          values[el.id.slice(4)] = parseFloat(el.value) || 0;
        }
        const out = compute(values);
        const mainEl = document.getElementById('seo-main');
        const subEl = document.getElementById('seo-sub');
        const rowsEl = document.getElementById('seo-rows');
        if (mainEl) mainEl.textContent = out.main;
        if (subEl) subEl.textContent = out.sub;
        if (rowsEl) {
          rowsEl.innerHTML = out.rows.map(([k, val]) =>
            `<div class="breakdown-table-row"><span class="breakdown-row-label">${k}</span><span class="breakdown-row-val">${val}</span></div>`
          ).join('');
        }
      };

      for (const el of inputs) el.addEventListener('input', update);
      update();
    }

    if (document.getElementById('seo-app-mount')) {
      mountStandaloneToolHost(toolId.startsWith('tool-') ? toolId : `tool-${toolId}`);
    }
  }

  global.AgroSeoWidget = { initSeoPage, COMPUTERS };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initSeoPage);
    else initSeoPage();
  }
})(typeof window !== 'undefined' ? window : globalThis);
