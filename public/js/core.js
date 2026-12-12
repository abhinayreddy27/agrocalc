/**
 * AgroCalc 2.0 Core UX Enhancements:
 * - Recently used calculators
 * - Autocomplete + Voice Search
 * - Farmer Super Tools vs Universal Calculators split tabs
 * - Accessible inline input validation
 * - Formula explanations + PDF/Excel/Share buttons inside tool result cards
 * - Offline banner & Telugu/English extensions
 */
(function (global) {
  'use strict';

  const RECENT_KEY = 'agrocalc_recent_tools';
  const FARMER_TOOL_IDS = new Set([
    'tool-vaddi', 'tool-meter-vaddi', 'tool-fertilizer', 'tool-spray', 'tool-paddy',
    'tool-kata', 'tool-mirchi', 'tool-cotton', 'tool-dharani', 'tool-borewell',
    'tool-drip', 'tool-livestock', 'tool-tractor', 'tool-plot', 'tool-layout',
    'tool-house-tax', 'tool-survey', 'tool-dairy', 'tool-cattle-feed',
    'tool-leveling', 'tool-land-partition', 'tool-agri-loan',
    'tool-seed-rate', 'tool-irrigation', 'tool-crop-profit',
    'tool-plant-population', 'tool-machinery-labour',
    'tool-crop-calendar', 'tool-kusum-pump', 'tool-compost-pit'
  ]);

  const FORMULA_GUIDES = {
    'tool-vaddi': {
      en: 'Simple Rural Monthly Interest: 1 Month Interest = Principal × (Rate / 100); 1 Day Interest = (1 Month Interest) / 30; Total Interest = (Months × 1 Month Int) + (Days × 1 Day Int). Annualized APR = Monthly Rate × 12.',
      te: 'గ్రామీణ నెలవారీ వడ్డీ సూత్రం: 1 నెల వడ్డీ = అసలు × (రేటు / 100); 1 రోజు వడ్డీ = నెల వడ్డీ / 30; మొత్తం వడ్డీ = (నెలలు × నెల వడ్డీ) + (రోజులు × రోజు వడ్డీ).'
    },
    'tool-paddy': {
      en: 'Net Weight (kg) = ((Bags × BagWeight) - (Bags × TareKg)) × (1 - Moisture%/100). Quintals = NetKg / 100. Net Revenue = (Quintals × MSP) - Expenses. Milled Rice ≈ Quintals × 0.67.',
      te: 'నికర బరువు = ((బస్తాలు × బస్తా బరువు) - తరుగు) × (1 - తేమ%/100). క్వింటాళ్లు = నికర కిలోలు / 100. నికర ఆదాయం = (క్వింటాళ్లు × MSP) - ఖర్చులు.'
    },
    'tool-fertilizer': {
      en: 'Bags = ceil(Total Acres × Recommended Bags/Acre × 10) / 10. Basal dose applies 100% DAP + 33% Urea + 50% MOP; remaining Urea & MOP split at 25-30 and 45-50 days.',
      te: 'ఎరువుల బస్తాలు = మొత్తం ఎకరాలు × సిఫార్సు మోతాదు/ఎకరం. దుక్కిలో 100% డీఏపీ + 33% యూరియా + 50% పొటాష్; మిగిలినది 25-30 మరియు 45-50 రోజుల్లో వేయాలి.'
    },
    'tool-spray': {
      en: 'Total Tanks = ceil(Total Acres × Tanks/Acre). Total Water = Total Tanks × Tank Size (L). Chemical Volume = Dose per Tank × Total Tanks (or Dose/L × Total Water).',
      te: 'మొత్తం స్ప్రే ట్యాంకులు = మొత్తం ఎకరాలు × ఎకరానికి ట్యాంకులు. మొత్తం నీరు = ట్యాంకులు × ట్యాంక్ సైజు. మందు పరిమాణం = ట్యాంక్ మోతాదు × మొత్తం ట్యాంకులు.'
    },
    'tool-dharani': {
      en: 'Telangana Standard Conversions: 1 Acre = 40 Guntas = 4,840 Sq. Yards (Gajam) = 43,560 Sq. Ft = 100 Cents; 1 Gunta = 121 Gajam; 1 Ankanam = 8 Gajam. Estimated fee = land value × quoted rate ÷ 100 + quoted fixed fees.',
      te: 'తెలంగాణ ధరణి కొలతలు: 1 ఎకరం = 40 గుంటలు = 4,840 గజాలు = 100 సెంట్లు; 1 గుంట = 121 గజాలు; 1 అంకణం = 8 గజాలు. అంచనా రుసుము = భూమి ధర × మీరు ఇచ్చిన శాతం ÷ 100 + ఇతర రుసుములు.'
    },
    'tool-gst': {
      en: 'Add GST: GST = Base × (Rate/100); CGST = SGST = GST/2. Remove GST (Inclusive): Base = Total / (1 + Rate/100); GST = Total - Base.',
      te: 'GST కలపడం: పన్ను = అసలు × (రేటు/100); CGST = SGST = పన్ను/2. GST తీసివేత: అసలు = మొత్తం / (1 + రేటు/100).'
    },
    'tool-loan': {
      en: 'Reducing-Balance EMI = P × r × (1+r)^n / ((1+r)^n - 1), where P = Principal, r = Annual Rate / 1200, n = Tenure in months.',
      te: 'నెలవారీ EMI = P × r × (1+r)^n / ((1+r)^n - 1), ఇక్కడ P = రుణం, r = నెలవారీ వడ్డీ రేటు, n = నెలలు.'
    },
    'tool-sip': {
      en: 'Monthly SIP Future Value = P × [((1+i)^n - 1) / i] × (1+i), where P = Monthly SIP, i = Annual Return / 1200, n = Months.',
      te: 'SIP భవిష్యత్తు విలువ = P × [((1+i)^n - 1) / i] × (1+i), ఇక్కడ P = నెలవారీ SIP, i = నెలవారీ రాబడి రేటు, n = నెలలు.'
    },
    'tool-seed-rate': {
      en: 'Adjusted Seed Rate = Base Seed/Acre × (Standard Germination% / Actual Germination%) × Total Acres. Accounts for germination loss before sowing.',
      te: 'సర్దుబాటు చేసిన విత్తన మోతాదు = సాధారణ మోతాదు × (ప్రమాణ మొలక% / అసలు మొలక%) × మొత్తం ఎకరాలు.'
    },
    'tool-irrigation': {
      en: 'Daily Crop Water (Liters) = Area (m²) × ETc (mm/day) / Application Efficiency (Drip 0.90, Sprinkler 0.75, Flood 0.55). Pump Hours = Total Liters / Pump LPH.',
      te: 'రోజువారీ నీటి అవసరం (లీటర్లు) = విస్తీర్ణం (చ.మీ) × పంట బాష్పీభవనం (mm) / సాగు సామర్థ్యం (డ్రిప్ 90%, ఫ్లడ్ 55%).'
    },
    'tool-crop-profit': {
      en: 'Net Profit = (Yield × Price) - Total Input Costs. Break-Even Yield = Total Cost / Market Price. Break-Even Price = Total Cost / Expected Yield.',
      te: 'నికర లాభం = (దిగుబడి × మార్కెట్ ధర) - మొత్తం పెట్టుబడి. బ్రేక్-ఈవెన్ ధర = మొత్తం ఖర్చు / అంచనా దిగుబడి.'
    },
    'tool-plant-population': {
      en: 'Plants/Acre = (4,046.86 m² / (RowSpacing_m × PlantSpacing_m)) × (1 + GapFill%). Ensures optimal canopy & yield density.',
      te: 'ఎకరానికి మొక్కలు = (4,046.86 చ.మీ / (వరుస దూరం × మొక్క దూరం)) × (1 + గ్యాప్ ఫిల్లింగ్%).'
    },
    'tool-machinery-labour': {
      en: 'Total Operation Cost = Sum(Machinery Hours/Acres × Rate) + Sum(Workers × Days × Daily Wage). Cost/Acre = Total Cost / Total Acres.',
      te: 'మొత్తం ఖర్చు = యంత్ర అద్దె + (కూలీల సంఖ్య × రోజులు × రోజు కూలీ). ఎకరా ఖర్చు = మొత్తం ఖర్చు / ఎకరాలు.'
    }
  };

  function getRecentTools() {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function recordRecentTool(toolId) {
    if (!toolId || !toolId.startsWith('tool-')) return;
    let list = getRecentTools().filter((x) => x !== toolId);
    list.unshift(toolId);
    list = list.slice(0, 6);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(list));
      // Privacy-first strictly local on-device usage counter (no external tracking)
      const rawStats = localStorage.getItem('agrocalc_local_stats');
      const stats = rawStats ? JSON.parse(rawStats) : {};
      stats[toolId] = (Number(stats[toolId]) || 0) + 1;
      localStorage.setItem('agrocalc_local_stats', JSON.stringify(stats));
    } catch (e) {}
    renderRecentShelf();
  }

  function renderRecentShelf() {
    const sec = document.getElementById('recent-section');
    const grid = document.getElementById('recent-grid');
    if (!sec || !grid) return;

    grid.innerHTML = '';
    const list = Array.from(new Set(getRecentTools()));
    if (!list.length) {
      sec.style.display = 'none';
      return;
    }

    let rendered = 0;
    for (const toolId of list) {
      const orig = document.querySelector(`#view-dashboard .dashboard-category[data-region-group]:not(#favorites-section):not(#recent-section) .tool-card[data-open="${toolId}"]`);
      if (orig) {
        const clone = orig.cloneNode(true);
        const favBtn = clone.querySelector('.card-fav-btn');
        if (favBtn) favBtn.remove();
        clone.addEventListener('click', () => {
          if (typeof global.openTool === 'function') global.openTool(toolId);
        });
        grid.appendChild(clone);
        rendered++;
      }
    }
    sec.style.display = rendered > 0 ? 'block' : 'none';
  }

  function validateDashboardCards() {
    const cards = document.querySelectorAll('#view-dashboard .dashboard-category[data-region-group]:not(#favorites-section):not(#recent-section) .tool-card[data-open]');
    const seen = new Set();
    cards.forEach((card) => {
      const toolId = card.getAttribute('data-open') || '';
      const h4 = card.querySelector('.tool-card-info h4, .tool-info h4, h4');
      const p = card.querySelector('.tool-card-info p, .tool-info p, p');
      const icon = card.querySelector('.tool-card-icon, .tool-icon');
      const title = (h4?.textContent || '').trim();
      const desc = (p?.textContent || '').trim();
      const iconTxt = (icon?.textContent || '').trim();
      const hasIcon = !!(iconTxt || icon?.querySelector('svg'));

      if (seen.has(toolId)) {
        console.warn('[AgroCalc] Duplicate tool card detected and removed:', toolId);
        card.remove();
        return;
      }
      seen.add(toolId);

      if (!toolId || !title || title === '...' || !desc || !hasIcon) {
        console.warn('[AgroCalc] Incomplete tool card detected:', { toolId, title, desc, iconTxt });
        if (!title && h4) h4.textContent = toolId.replace(/^tool-/, '').replace(/-/g, ' ');
        if (!desc && p) p.textContent = 'Offline utility & instant calculator.';
        if (!hasIcon && icon) icon.textContent = '🧮';
        if (!toolId) card.style.display = 'none';
      }
    });
  }

  function updateHeroToolCount() {
    const chip = document.getElementById('hero-count-chip');
    const count = new Set(
      Array.from(document.querySelectorAll('#view-dashboard .tool-card[data-open]'))
        .map((c) => c.getAttribute('data-open'))
        .filter((id) => id && id.startsWith('tool-'))
    ).size;
    if (chip && count > 0) {
      const isTe = global.STATE?.lang === 'te';
      chip.textContent = isTe
        ? `✨ ${count} కాలిక్యులేటర్లు • లైవ్ వాతావరణం & మండి • ఫామ్ మేనేజర్`
        : `✨ ${count} Calculators • Live Weather & Mandi • My Farm Manager`;
    }
  }

  const TOOL_CONFIG_SECTIONS = {
    'tool-ssy': 'ssy',
    'tool-post-office': 'postOfficeRd',
    'tool-fd': 'fdRdDefaults',
    'tool-bank-rd': 'fdRdDefaults',
    'tool-paddy': 'msp',
    'tool-kata': 'msp',
    'tool-mirchi': 'msp',
    'tool-cotton': 'msp',
    'tool-solar': 'pmSuryaGhar',
    'tool-drip': 'tsmipDrip',
    'tool-agri-loan': 'kcc',
    'tool-plot': 'telanganaRegistration',
    'tool-dharani': 'telanganaRegistration',
    'tool-gold-loan': 'goldLoan',
    'tool-power': 'electricitySlabs',
    'tool-water-bill': 'waterSlabs',
    'tool-gst': 'gstSlabs',
    'tool-gold': 'gstSlabs',
    'tool-salary': 'pfPtRules',
    'tool-survey': 'unitConstants',
    'tool-weight': 'unitConstants',
    'tool-leveling': 'unitConstants'
  };

  const INDICATIVE_DISCLAIMER_TOOLS = new Set([
    'tool-vaddi', 'tool-meter-vaddi', 'tool-dharani', 'tool-drip', 'tool-plot', 'tool-layout',
    'tool-house-tax', 'tool-land-partition', 'tool-agri-loan', 'tool-gold', 'tool-gold-exchange',
    'tool-gold-chit', 'tool-gold-loan', 'tool-chit', 'tool-post-office', 'tool-ssy', 'tool-gst',
    'tool-loan', 'tool-flat-loan', 'tool-mudra', 'tool-car-loan', 'tool-fd', 'tool-bank-rd',
    'tool-salary', 'tool-power', 'tool-solar', 'tool-water-bill', 'tool-sip'
  ]);

  const TOOL_KEYWORDS = {
    'tool-vaddi': 'vaddi interest apu వడ్డీ నెలవారీ రూపాయి',
    'tool-meter-vaddi': 'meter vaddi daily loan మైక్రో వడ్డీ',
    'tool-fertilizer': 'fertilizer urea dap mop npk yeruvu ఎరువులు',
    'tool-spray': 'spray pesticide tank pump పురుగుమందు స్ప్రే',
    'tool-paddy': 'paddy vari dhan rice mill msp వరి ధాన్యం',
    'tool-kata': 'kata kaata grain hamali moisture తరుగు కాటా',
    'tool-mirchi': 'mirchi chilli teja warangal khammam మిర్చి తేజ',
    'tool-cotton': 'cotton patti kapas ginning పత్తి కపాస్',
    'tool-dharani': 'dharani guntha gunta gajam acre cent ankanam bigha భూమి గజాలు గుంటలు',
    'tool-borewell': 'borewell casing motor pump బోరు మోటార్',
    'tool-drip': 'drip sprinkler tsmip subsidy బిందు తుంపర సేద్యం',
    'tool-livestock': 'sheep goat cattle meat weight గొర్రెలు మేకలు పశువులు',
    'tool-tractor': 'tractor jcb harvester ploughing దుక్కి ట్రాక్టర్',
    'tool-plot': 'plot area stamp duty registration gajalu ప్లాట్ రిజిస్ట్రేషన్',
    'tool-layout': 'layout road dtp hmda లేఅవుట్',
    'tool-house-tax': 'house tax gram panchayat ఇంటి పన్ను',
    'tool-survey': 'land survey 4 sided diagonal భూమి కొలత',
    'tool-dairy': 'dairy milk palu పాలు డైరీ',
    'tool-cattle-feed': 'cattle buffalo feed పాడి పశువులు దాణా',
    'tool-leveling': 'leveling brass murrum soil మట్టి బ్రాస్',
    'tool-land-partition': 'joint land partition family shares వారసత్వ వాటాలు',
    'tool-agri-loan': 'kcc crop loan subvention 4% కిసాన్ రుణం',
    'tool-seed-rate': 'seed rate germination విత్తనాలు మొలక',
    'tool-irrigation': 'irrigation water requirement etc నీటి పారుదల',
    'tool-crop-profit': 'crop profit break even roi పంట లాభం',
    'tool-plant-population': 'plant population spacing మొక్కల సంఖ్య',
    'tool-machinery-labour': 'machinery labour coolie కూలీ యంత్రాలు',
    'tool-gold': 'gold bangaram silver vendi ibja hallmark తులం బంగారం వెండి',
    'tool-gold-exchange': 'old gold exchange melting పాత బంగారం',
    'tool-gold-chit': 'gold chit బంగారం చీటీ',
    'tool-gold-loan': 'gold loan girvi ltv తాకట్టు రుణం',
    'tool-chit': 'chit fund chiti చీటీ పాట',
    'tool-post-office': 'post office rd పోస్ట్ ఆఫీస్',
    'tool-ssy': 'ssy sukanya samriddhi సుకన్య',
    'tool-gst': 'gst tax cgst sgst జీఎస్టీ',
    'tool-loan': 'loan emi home mortgage లోన్ ఈఎంఐ',
    'tool-flat-loan': 'flat apr reducing loan వడ్డీ',
    'tool-mudra': 'mudra loan pmmy ముద్రా',
    'tool-car-loan': 'car bike vehicle loan కారు బైక్ లోన్',
    'tool-fd': 'fd fixed deposit ఫిక్స్‌డ్ డిపాజిట్',
    'tool-bank-rd': 'bank rd recurring deposit ఆర్డీ',
    'tool-salary': 'salary ctc pf pt jeetham జీతం',
    'tool-power': 'electricity power current bill కరెంట్ బిల్లు',
    'tool-solar': 'solar rooftop surya ghar సోలార్ సూర్య ఘర్',
    'tool-water-bill': 'water bill neellu నీళ్ల బిల్లు',
    'tool-currency': 'currency forex dollar usd sgd డాలర్ రూపాయి',
    'tool-sip': 'sip mutual fund compounding మ్యూచువల్ ఫండ్',
    'tool-weight': 'weight tola pavan sovereign quintal బరువు తులం'
  };

  function normalizeSearch(text) {
    return String(text || '').normalize('NFKC').toLowerCase()
      .replace(/[\u200c\u200d]/g, '')
      .replace(/[౦-౯]/g, (digit) => String(digit.charCodeAt(0) - 0x0C66));
  }

  function matchesSearch(text, query) {
    const searchable = normalizeSearch(text);
    return normalizeSearch(query).trim().split(/\s+/).every((term) => searchable.includes(term));
  }

  function getCardSearchBlob(card) {
    const id = card.getAttribute('data-open') || '';
    return `${card.textContent || ''} ${id} ${TOOL_KEYWORDS[id] || ''} ${card.dataset.keywords || ''}`.toLowerCase();
  }

  function collectActiveResultText(container) {
    const title = container.querySelector('.tool-detail-header h3, .calc-section-title')?.textContent?.trim() || 'AgroCalc Result';
    const hero = container.querySelector('.output-hero-val, .res-hero-main')?.textContent?.trim() || '';
    const rows = Array.from(container.querySelectorAll('.breakdown-item, .breakdown-table-row')).map((row) => {
      const l = row.querySelector('.breakdown-label, .breakdown-row-label')?.textContent?.trim() || '';
      const v = row.querySelector('.breakdown-val, .breakdown-row-val')?.textContent?.trim() || '';
      return l && v ? `${l}: ${v}` : '';
    }).filter(Boolean);
    return [title, hero ? `Result: ${hero}` : '', ...rows, 'Calculated on AgroCalc (https://agrocalcc.netlify.app/)'].filter(Boolean).join('\n');
  }

  function associateCalculatorLabels(container) {
    container.querySelectorAll('label:not([for])').forEach((label) => {
      if (label.querySelector('input, select, textarea')) return;
      const adjacent = label.nextElementSibling;
      const field = adjacent?.matches('input[id]:not([type="hidden"]), select[id], textarea[id]')
        ? adjacent : null;
      if (field && !field.labels.length && !field.hasAttribute('aria-label') &&
          !field.hasAttribute('aria-labelledby')) label.htmlFor = field.id;
    });
  }

  function enhanceOpenedTool(toolId) {
    const container = document.getElementById('tool-view-content');
    if (!container) return;
    associateCalculatorLabels(container);
    if (!container.dataset.labelsObserved) {
      container.dataset.labelsObserved = '1';
      new MutationObserver(() => associateCalculatorLabels(container)).observe(container, { childList: true, subtree: true });
    }
    const isTe = global.STATE?.lang === 'te';

    // 0. Rates-as-of attribution & Indicative regulatory disclaimer
    const cardTarget = container.querySelector('.tool-detail-card, .calc-card') || container;
    const cfgKey = TOOL_CONFIG_SECTIONS[toolId];
    const cfgEntry = cfgKey && global.AGRO_RATES_CONFIG ? global.AGRO_RATES_CONFIG[cfgKey] : null;
    if (cfgEntry && !cardTarget.querySelector('.config-asof-strip')) {
      const strip = document.createElement('div');
      strip.className = 'config-asof-strip';
      strip.innerHTML = `📅 <strong>${isTe ? 'రేట్ల తేదీ (Rates as of):' : 'Rates as of:'}</strong> ${global.escapeHtml(cfgEntry.asOf)} • <span>${global.escapeHtml(cfgEntry.source)}</span>`;
      cardTarget.appendChild(strip);
    }
    if (INDICATIVE_DISCLAIMER_TOOLS.has(toolId) && !cardTarget.querySelector('.indicative-disclaimer-box')) {
      const disc = document.createElement('div');
      disc.className = 'indicative-disclaimer-box';
      disc.textContent = isTe
        ? '⚠️ ఇది కేవలం అంచనా మాత్రమే. తుది నిర్ణయం తీసుకునే ముందు మీ బ్యాంక్ / మీసేవ / సంబంధిత శాఖలో నిర్ధారించుకోండి.'
        : '⚠️ Indicative only. Confirm with your bank / MeeSeva / department before acting.';
      cardTarget.appendChild(disc);
    }

    // 1. Accessible input validation
    container.querySelectorAll('input[type="number"]').forEach((inp) => {
      if (inp.dataset.agroValidated) return;
      inp.dataset.agroValidated = '1';
      if (!inp.hasAttribute('min') && !inp.id.includes('temp') && !inp.id.includes('bal')) {
        inp.setAttribute('min', '0');
      }
      const validateField = () => {
        const raw = inp.value.trim();
        let errMsg = '';
        const minAttr = inp.getAttribute('min');
        const maxAttr = inp.getAttribute('max');
        const num = Number(raw);
        if (raw !== '' && !Number.isFinite(num)) {
          errMsg = isTe ? 'దయచేసి సరైన సంఖ్యను నమోదు చేయండి.' : 'Please enter a valid number.';
        } else if (raw !== '' && minAttr !== null && num < Number(minAttr)) {
          errMsg = isTe ? `విలువ ${minAttr} కంటే తక్కువగా ఉండకూడదు.` : `Value must be at least ${minAttr}.`;
        } else if (raw !== '' && maxAttr !== null && num > Number(maxAttr)) {
          errMsg = isTe ? `విలువ ${maxAttr} కంటే ఎక్కువగా ఉండకూడదు.` : `Value cannot exceed ${maxAttr}.`;
        }

        let errEl = inp.parentElement?.querySelector('.input-error-msg[data-for="' + inp.id + '"]');
        if (errMsg) {
          inp.classList.add('is-invalid');
          inp.setAttribute('aria-invalid', 'true');
          if (!errEl && inp.parentElement) {
            errEl = document.createElement('div');
            errEl.className = 'input-error-msg';
            errEl.setAttribute('data-for', inp.id);
            errEl.setAttribute('role', 'alert');
            inp.parentElement.appendChild(errEl);
          }
          if (errEl) errEl.textContent = errMsg;
        } else {
          inp.classList.remove('is-invalid');
          inp.removeAttribute('aria-invalid');
          if (errEl) errEl.remove();
        }
      };
      inp.addEventListener('input', validateField);
      inp.addEventListener('blur', validateField);
    });

    // 2. Inject Unified Action Toolbar (Reset, Copy, WhatsApp, PDF, Excel, Print, Feedback) + Formula explanation
    const card = container.querySelector('.tool-detail-card, .calc-card') || container;
    if (!card.querySelector('.result-export-bar')) {
      const icon = name => global.AgroIcons?.render(name, { size: 16 }) || '';
      const bar = document.createElement('div');
      bar.className = 'result-export-bar';
      bar.innerHTML = `
        <button type="button" class="btn-export-pill" data-tool-reset>${icon('refresh')} ${isTe ? 'రీసెట్' : 'Reset'}</button>
        <button type="button" class="btn-export-pill" data-tool-copy>${icon('copy')} ${isTe ? 'ఫలితం కాపీ' : 'Copy'}</button>
        <button type="button" class="btn-export-pill" data-tool-wa>${icon('share')} ${isTe ? 'వాట్సాప్' : 'WhatsApp'}</button>
        <button type="button" class="btn-export-pill" data-export-pdf>${icon('download')} PDF</button>
        <button type="button" class="btn-export-pill" data-export-excel>${icon('table')} Excel</button>
        <button type="button" class="btn-export-pill" data-export-print>${icon('file-text')} ${isTe ? 'ప్రింట్' : 'Print'}</button>
        <button type="button" class="btn-export-pill" data-tool-feedback>${icon('info')} ${isTe ? 'తప్పు నివేదించు' : 'Report Issue'}</button>
      `;
      bar.querySelector('[data-tool-reset]').onclick = () => {
        if (typeof global.openTool === 'function') global.openTool(toolId);
      };
      bar.querySelector('[data-tool-copy]').onclick = () => {
        if (!global.AgroExports?.collectActiveToolReport(container)) return;
        const nativeCopy = container.querySelector('.btn-copy, .btn-action-copy');
        if (nativeCopy && typeof nativeCopy.click === 'function') {
          nativeCopy.click();
        } else {
          global.AgroLegacy?.copyText?.(collectActiveResultText(container));
        }
      };
      bar.querySelector('[data-tool-wa]').onclick = () => {
        if (!global.AgroExports?.collectActiveToolReport(container)) return;
        const nativeShare = container.querySelector('.btn-share, .btn-action-whatsapp');
        if (nativeShare && typeof nativeShare.click === 'function') {
          nativeShare.click();
        } else {
          global.AgroLegacy?.shareWhatsApp?.(collectActiveResultText(container));
        }
      };
      bar.querySelector('[data-export-pdf]').onclick = () => global.AgroExports?.exportActiveToolPDF();
      bar.querySelector('[data-export-excel]').onclick = () => global.AgroExports?.exportActiveToolExcel();
      bar.querySelector('[data-export-print]').onclick = () => {
        if (global.AgroExports?.collectActiveToolReport(container)) window.print();
      };
      bar.querySelector('[data-tool-feedback]').onclick = () => {
        global.__agroFeedbackContextTool = toolId;
        if (typeof global.openPlatformSection === 'function') global.openPlatformSection('feedback');
      };
      card.appendChild(bar);
      const resultActions = bar.querySelectorAll('[data-tool-copy], [data-tool-wa], [data-export-pdf], [data-export-excel], [data-export-print]');
      const syncActions = () => {
        const valid = Boolean(global.AgroExports?.collectActiveToolReport(container));
        resultActions.forEach(button => { button.disabled = !valid; });
      };
      if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(syncActions).observe(card, { subtree: true, childList: true, characterData: true,
          attributes: true, attributeFilter: ['style', 'hidden', 'data-result-valid'] });
      }
      syncActions();
    }

    if (!card.querySelector('.formula-explain-box')) {
      const guide = FORMULA_GUIDES[toolId] || {
        en: 'See the worked example and units in the calculator guide.',
        te: 'ఉదాహరణ, యూనిట్ల కోసం కాలిక్యులేటర్ గైడ్ చూడండి.'
      };
      const details = document.createElement('details');
      details.className = 'formula-explain-box';
      details.innerHTML = `
        <summary>${isTe ? 'సూత్రం, లెక్కింపు విధానం' : 'Formula and worked example'}</summary>
        <p style="margin-top:0.5rem;">${isTe ? guide.te : guide.en}</p>
        <a href="/calculators/${toolId.slice(5)}/">${isTe ? 'కాలిక్యులేటర్ గైడ్' : 'Calculator guide'}</a>
      `;
      card.appendChild(details);
    }
  }

  function initAutocompleteAndVoiceSearch() {
    const input = document.getElementById('tool-search');
    const acBox = document.getElementById('search-autocomplete');
    const voiceBtn = document.getElementById('voice-search-btn');
    if (!input || !acBox) return;

    const getItems = () => {
      const items = [];
      const seen = new Set();
      document.querySelectorAll('#view-dashboard .dashboard-category[data-region-group]:not(#favorites-section):not(#recent-section) .tool-card[data-open]').forEach((c) => {
        const id = c.getAttribute('data-open');
        if (!id || seen.has(id)) return;
        seen.add(id);
        const title = c.querySelector('h4')?.textContent?.trim() || id;
        const desc = c.querySelector('p')?.textContent?.trim() || '';
        const cat = FARMER_TOOL_IDS.has(id) ? 'Farmer Tool' : 'Universal';
        const kw = `${TOOL_KEYWORDS[id] || ''} ${c.dataset.keywords || ''}`.trim();
        items.push({ type: 'tool', id, title, desc, cat, kw });
      });
      items.push(
        { type: 'platform', id: 'weather', title: 'Village Weather & Rainfall Forecast', desc: 'Local weather observations and a short forecast', cat: 'Weather', kw: 'weather rain forecast వాతావరణం వర్షం' },
        { type: 'platform', id: 'mandi', title: 'Telangana & India Mandi Prices', desc: 'Live APMC / tgmarketing agricultural market rates, arrivals & crop comparison', cat: 'Mandi', kw: 'mandi market cotton paddy mirchi మండి ధరలు' },
        { type: 'platform', id: 'farm-manager', title: 'My Farm Manager & Income/Expense Tracker', desc: 'Farmer profiles, multiple farms, crop calendar, reminders & PDF/Excel reports', cat: 'Farm Manager', kw: 'farm profile khata calendar పొలం లెక్క' },
        { type: 'platform', id: 'crop-disease', title: 'Crop Disease Guide & Image Guidance', desc: 'Symptoms, IPM control & leaf image assessment', cat: 'Crop Health', kw: 'disease pest leaf తెగులు పురుగు' },
        { type: 'platform', id: 'schemes', title: 'Government Scheme Eligibility Checker', desc: 'PM-KISAN, Rythu Bharosa, PMFBY, KCC, TSMIP, PM-KUSUM', cat: 'Schemes', kw: 'schemes yojana bharosa పథకాలు' }
      );
      return items;
    };

    let activeIdx = -1;

    const selectACItem = (el) => {
      if (!el) return;
      const t = el.getAttribute('data-ac-type');
      const id = el.getAttribute('data-ac-id');
      acBox.style.display = 'none';
      if (t === 'platform' && typeof global.openPlatformSection === 'function') {
        global.openPlatformSection(id);
      } else if (typeof global.openTool === 'function') {
        global.openTool(id);
      }
    };

    const renderAC = (query) => {
      const q = (query || '').toLowerCase().trim();
      if (!q) {
        acBox.style.display = 'none';
        acBox.innerHTML = '';
        activeIdx = -1;
        return;
      }
      const matches = getItems()
        .filter((it) => matchesSearch(`${it.title} ${it.desc} ${it.cat} ${it.id} ${it.kw || ''}`, q))
        .slice(0, 8);

      if (!matches.length) {
        const isTe = global.STATE?.lang === 'te';
        acBox.innerHTML = `
          <div class="ac-empty" style="padding:0.75rem 1rem; display:flex; align-items:center; justify-content:space-between; gap:0.5rem; flex-wrap:wrap; color:var(--text-muted); font-size:0.88rem;">
            <span>${isTe ? `"${global.escapeHtml(q)}" కోసం ఫలితాలు లేవు` : `No matching calculators found for "${global.escapeHtml(q)}"`}</span>
            <button type="button" class="btn-text-action" id="btn-ac-suggest" style="font-size:0.8rem;">${isTe ? 'సూచించండి' : 'Suggest this calculator'}</button>
          </div>
        `;
        acBox.style.display = 'block';
        acBox.querySelector('#btn-ac-suggest')?.addEventListener('mousedown', (e) => {
          e.preventDefault();
          acBox.style.display = 'none';
          global.openPlatformSection?.('feedback');
        });
        return;
      }

      acBox.innerHTML = matches.map((m, idx) => `
        <div class="ac-item ${idx === activeIdx ? 'active' : ''}" role="option" data-ac-type="${m.type}" data-ac-id="${m.id}">
          <div class="ac-item-left">
            <span class="ac-item-title">${global.escapeHtml(m.title)}</span>
          </div>
          <span class="ac-item-cat">${global.escapeHtml(m.cat)}</span>
        </div>
      `).join('');
      acBox.style.display = 'block';

      acBox.querySelectorAll('.ac-item').forEach((el) => {
        el.onmousedown = (e) => {
          e.preventDefault();
          selectACItem(el);
        };
      });
    };

    input.addEventListener('input', () => {
      const q = input.value.toLowerCase().trim();
      if (global.AgroAgriTools?.NEW_AGRI_CARDS) {
        global.AgroAgriTools.NEW_AGRI_CARDS.forEach((t) => {
          const card = document.querySelector(`#view-dashboard .dashboard-category[data-region-group="telangana"] .tool-card[data-open="${t.id}"]`);
          if (card) {
            const matches = !q || card.textContent.toLowerCase().includes(q) || t.id.includes(q);
            card.style.display = matches ? 'flex' : 'none';
          }
        });
        const tgSec = document.querySelector('#view-dashboard .dashboard-category[data-region-group="telangana"]');
        if (tgSec && q) {
          const anyVisible = Array.from(tgSec.querySelectorAll('.tool-card')).some((c) => c.style.display !== 'none');
          if (anyVisible) tgSec.style.display = 'block';
        }
      }
      renderAC(input.value);
    });
    input.addEventListener('focus', () => { if (input.value.trim()) renderAC(input.value); });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-box-wrap')) {
        acBox.style.display = 'none';
      }
    });

    input.addEventListener('keydown', (e) => {
      const rows = Array.from(acBox.querySelectorAll('.ac-item'));
      if (!rows.length || acBox.style.display === 'none') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % rows.length;
        rows.forEach((r, idx) => r.classList.toggle('active', idx === activeIdx));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + rows.length) % rows.length;
        rows.forEach((r, idx) => r.classList.toggle('active', idx === activeIdx));
      } else if (e.key === 'Enter') {
        const targetRow = activeIdx >= 0 ? rows[activeIdx] : rows[0];
        if (targetRow) {
          e.preventDefault();
          selectACItem(targetRow);
        }
      } else if (e.key === 'Escape') {
        acBox.style.display = 'none';
      }
    }, true);

    if (voiceBtn) {
      const SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;
      voiceBtn.addEventListener('click', () => {
        const isTe = global.STATE?.lang === 'te';
        if (!SpeechRec) {
          global.AgroLegacy?.showToast(isTe ? '⚠️ ఈ బ్రౌజర్‌లో వాయిస్ సెర్చ్ అందుబాటులో లేదు.' : '⚠️ Voice search is not supported in this browser.');
          return;
        }
        try {
          const rec = new SpeechRec();
          rec.lang = isTe ? 'te-IN' : 'en-IN';
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          voiceBtn.classList.add('listening');
          rec.onresult = (ev) => {
            const transcript = ev.results?.[0]?.[0]?.transcript || '';
            input.value = transcript;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.focus();
            global.AgroLegacy?.showToast(`🎙️ ${isTe ? 'వినబడింది' : 'Heard'}: "${transcript}"`);
          };
          rec.onerror = (ev) => {
            voiceBtn.classList.remove('listening');
            const err = ev?.error || '';
            const msg = err === 'not-allowed'
              ? (isTe ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది.' : 'Microphone permission denied.')
              : err === 'no-speech'
                ? (isTe ? 'మాట వినిపించలేదు. మళ్లీ ప్రయత్నించండి.' : 'No speech detected. Try again.')
                : (isTe ? 'వాయిస్ సెర్చ్ పని చేయలేదు.' : `Voice search unavailable (${err || 'browser restriction'}).`);
            global.AgroLegacy?.showToast(msg);
          };
          rec.onend = () => voiceBtn.classList.remove('listening');
          rec.start();
        } catch (err) {
          voiceBtn.classList.remove('listening');
          global.AgroLegacy?.showToast(isTe ? 'వాయిస్ సెర్చ్ ప్రారంభం కాలేదు.' : 'Could not start voice search.');
        }
      });
    }
  }

  function initSplitTabs() {
    const tabs = document.querySelectorAll('#section-split-bar .split-tab');
    if (!tabs.length) return;
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        const mode = tab.getAttribute('data-split');
        const cards = document.querySelectorAll('#view-dashboard .dashboard-category[data-region-group]:not(#favorites-section):not(#recent-section) .tool-card[data-open]');
        cards.forEach((c) => {
          const id = c.getAttribute('data-open');
          const isFarmer = FARMER_TOOL_IDS.has(id);
          if (mode === 'all') c.style.display = 'flex';
          else if (mode === 'farmer') c.style.display = isFarmer ? 'flex' : 'none';
          else if (mode === 'universal') c.style.display = !isFarmer ? 'flex' : 'none';
        });
        document.querySelectorAll('#view-dashboard .dashboard-category[data-region-group]').forEach((sec) => {
          if (sec.id === 'favorites-section' || sec.id === 'recent-section') return;
          const visible = Array.from(sec.querySelectorAll('.tool-card')).some((c) => c.style.display !== 'none');
          sec.style.display = visible ? 'block' : 'none';
        });
      });
    });
  }

  function initOfflineBanner() {
    const banner = document.getElementById('offline-status-banner');
    if (!banner) return;
    const syncBanner = () => {
      const online = typeof navigator !== 'undefined' && 'onLine' in navigator ? navigator.onLine : true;
      banner.style.display = online ? 'none' : 'block';
    };
    syncBanner();
    global.addEventListener('online', syncBanner);
    global.addEventListener('offline', syncBanner);
  }

  function updateToolSeoAndRoute(toolId) {
    if (typeof document === 'undefined') return;
    const defaultTitle = 'AgroCalc 2.0 - India\'s All-in-One Calculator & Farmer Platform';
    const defaultDesc = 'AgroCalc 2.0 - India\'s All-in-One Kisan & Universal Calculator Platform: 76 offline calculators, live mandi prices, village weather, farm manager, crop disease guide & government schemes in English and Telugu.';
    const metaDesc = document.querySelector('meta[name="description"]');

    if (!toolId) {
      document.title = defaultTitle;
      if (metaDesc) metaDesc.setAttribute('content', defaultDesc);
      return;
    }

    const card = document.querySelector(`#view-dashboard .dashboard-category .tool-card[data-open="${toolId}"]`);
    const title = card?.querySelector('h4')?.textContent?.trim() || toolId.replace(/^tool-/, '');
    const desc = card?.querySelector('p')?.textContent?.trim() || defaultDesc;
    document.title = `${title} — AgroCalc`;
    if (metaDesc) metaDesc.setAttribute('content', `${title}: ${desc}`);

    try {
      const slug = toolId.replace(/^tool-/, '');
      const targetHash = `#/${slug}`;
      if (global.location?.hash !== targetHash && global.history?.pushState) {
        global.history.pushState({ toolId }, '', targetHash);
      }
    } catch {}
  }

  function wrapOpenTool() {
    if (typeof global.openTool !== 'function' || global.openTool.__agroWrapped) return;
    const origOpenTool = global.openTool;
    const wrapped = function (toolId) {
      origOpenTool(toolId);
      recordRecentTool(toolId);
      enhanceOpenedTool(toolId);
      updateToolSeoAndRoute(toolId);
    };
    wrapped.__agroWrapped = true;
    global.openTool = wrapped;

    const resetHomeSeo = () => {
      updateToolSeoAndRoute(null);
      try {
        if ((global.location?.hash || '').startsWith('#/') && global.history?.replaceState) {
          global.history.replaceState(null, '', global.location.pathname + global.location.search);
        }
      } catch {}
    };
    document.getElementById('btn-back-home')?.addEventListener('click', resetHomeSeo);
    document.getElementById('brand-home-btn')?.addEventListener('click', resetHomeSeo);

    global.addEventListener?.('popstate', () => {
      const h = global.location?.hash || '';
      if (h.startsWith('#/') && h.length > 2) {
        const slug = h.slice(2).toLowerCase();
        if (slug === 'admin') {
          global.openPlatformSection?.('admin');
        } else {
          const toolId = slug.startsWith('tool-') ? slug : `tool-${slug}`;
          if (document.querySelector(`.tool-card[data-open="${toolId}"]`)) {
            origOpenTool(toolId);
            enhanceOpenedTool(toolId);
            updateToolSeoAndRoute(toolId);
          }
        }
      } else if (!h || h === '#') {
        document.getElementById('btn-back-home')?.click();
      }
    });
  }

  function initSectionCollapse() {
    const isTe = global.STATE?.lang === 'te';
    const LIMIT = 8;
    document.querySelectorAll('#view-dashboard .dashboard-category[data-region-group]:not(#favorites-section):not(#recent-section)').forEach((sec) => {
      const grid = sec.querySelector('.tools-grid');
      if (!grid) return;
      const cards = Array.from(grid.querySelectorAll('.tool-card[data-open]'));
      cards.forEach((c) => c.classList.remove('is-cat-collapsed'));
      const oldBtn = sec.querySelector('.btn-show-all-cat');
      if (oldBtn) oldBtn.remove();

      if (cards.length > LIMIT && !sec.dataset.expandedAll) {
        cards.slice(LIMIT).forEach((c) => c.classList.add('is-cat-collapsed'));
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-show-all-cat';
        const rem = cards.length - LIMIT;
        btn.textContent = isTe
          ? `మొత్తం ${cards.length} టూల్స్ చూడండి (+${rem} మరిన్ని) ▼`
          : `Show all ${cards.length} tools (+${rem} more) ▼`;
        btn.onclick = () => {
          sec.dataset.expandedAll = '1';
          initSectionCollapse();
        };
        sec.appendChild(btn);
      } else if (cards.length > LIMIT && sec.dataset.expandedAll === '1') {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-show-all-cat';
        btn.textContent = isTe ? 'తక్కువ చూపించు ▲' : 'Show fewer ▲';
        btn.onclick = () => {
          delete sec.dataset.expandedAll;
          initSectionCollapse();
        };
        sec.appendChild(btn);
      }
    });
  }

  function applyCardKeywords() {
    document.querySelectorAll('#view-dashboard .dashboard-category .tool-card[data-open]').forEach((c) => {
      const id = c.getAttribute('data-open') || '';
      if (TOOL_KEYWORDS[id]) c.dataset.keywords = TOOL_KEYWORDS[id];
    });
  }

  function initCoreUX() {
    wrapOpenTool();
    validateDashboardCards();
    applyCardKeywords();
    initSectionCollapse();
    renderRecentShelf();
    initAutocompleteAndVoiceSearch();
    initSplitTabs();
    initOfflineBanner();
    updateHeroToolCount();

    const langBtn = document.getElementById('lang-toggle-btn');
    if (langBtn) {
      langBtn.addEventListener('click', () => {
        setTimeout(() => {
          validateDashboardCards();
          applyCardKeywords();
          initSectionCollapse();
          updateHeroToolCount();
          if (global.STATE?.currentTool) enhanceOpenedTool(global.STATE.currentTool);
        }, 30);
      });
    }
  }

  global.AgroCore = {
    FARMER_TOOL_IDS,
    TOOL_KEYWORDS,
    getCardSearchBlob,
    matchesSearch,
    initCoreUX,
    initSectionCollapse,
    enhanceOpenedTool,
    renderRecentShelf,
    updateHeroToolCount,
    recordRecentTool,
    validateDashboardCards
  };
})(window);
