/**
 * AgroCalc 2.0 - Unified Task-First UI Shell, Category Views, Settings, Onboarding & Two-Panel Calculator Template
 * Preserves all 76 calculator formulas, DOM IDs, and localStorage formats.
 */
(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    themeMode: 'agrocalc_theme_mode',
    fontScale: 'agrocalc_font_scale',
    quickTiles: 'agrocalc_quick_tiles_v1',
    recentTools: 'agrocalc_recent_tools',
    recentSearches: 'agrocalc_recent_searches',
    onboarded: 'agrocalc_onboarded_v1',
    role: 'agrocalc_user_role_v1'
  };

  const BACKUP_LISTS = new Set([
    'omni_history', 'omni_favorites', 'omni_favs', 'agro_farm_records_v1',
    'agrocalc_saved_comparisons_v1', 'agrocalc_price_compares_v1',
    'agro_quick_tiles_v1', STORAGE_KEYS.quickTiles
  ]);
  const BACKUP_SETTINGS = {
    omni_lang: /^(en|te)$/,
    omni_theme: /^(light|dark|amoled|sunlight)$/,
    omni_color_theme: /^[a-z-]{1,32}$/,
    [STORAGE_KEYS.themeMode]: /^(light|dark|amoled|sunlight)$/
  };
  const BACKUP_KEYS = [...BACKUP_LISTS, ...Object.keys(BACKUP_SETTINGS)];

  const ROLE_QUICK_TILES = {
    farmer: ['tool-vaddi', 'tool-dharani', 'tool-gold', 'tool-loan', 'tool-paddy', 'tool-gst', 'tool-fertilizer', 'tool-kata'],
    shop: ['tool-gst', 'tool-margin', 'tool-discount', 'tool-vaddi', 'tool-gold', 'tool-calc', 'tool-loan', 'tool-words'],
    student: ['tool-calc', 'tool-percent', 'tool-stats', 'tool-geometry', 'tool-currency', 'tool-unit', 'tool-speed', 'tool-temp']
  };
  const SHORTCUT_LABELS = {
    'tool-vaddi': ['Vaddi', 'వడ్డీ'],
    'tool-dharani': ['Land', 'భూమి'],
    'tool-gold': ['Gold', 'బంగారం'],
    'tool-loan': ['EMI', 'ఈఎంఐ'],
    'tool-paddy': ['Paddy', 'వరి'],
    'tool-gst': ['GST', 'జీఎస్టీ']
  };

  function mountCalculatorModes(content, toolId) {
    if (content.querySelector('.calculator-modes')) return;
    const group = global.AgroCalculatorGroups?.find((modes) => modes.some((mode) => `tool-${mode}` === toolId));
    if (!group) return;
    const labels = new Map(getAllToolEntries().map(({ id, title }) => [id, title]));
    const nav = document.createElement('nav');
    nav.className = 'calculator-modes';
    nav.setAttribute('aria-label', getLang() === 'te' ? 'సంబంధిత లెక్కలు' : 'Calculator modes');
    for (const mode of group) {
      const id = `tool-${mode}`;
      if (!labels.has(id)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = labels.get(id);
      if (toolId === id) button.setAttribute('aria-current', 'true');
      else button.addEventListener('click', () => global.openTool(id));
      nav.appendChild(button);
    }
    if (nav.childElementCount > 1) content.prepend(nav);
  }

  const CATEGORIES = [
    { id: 'farm', en: 'Farm & Crops', te: 'వ్యవసాయం & పంటలు', icon: 'leaf', tone: 'farm' },
    { id: 'land', en: 'Land & Registration', te: 'భూమి & రిజిస్ట్రేషన్', icon: 'map', tone: 'earth' },
    { id: 'money', en: 'Money & Loans', te: 'డబ్బు & రుణాలు', icon: 'rupee', tone: 'money' },
    { id: 'gold', en: 'Gold & Silver', te: 'బంగారం & వెండి', icon: 'gem', tone: 'gold' },
    { id: 'home', en: 'Home & Construction', te: 'ఇల్లు & నిర్మాణం', icon: 'brick', tone: 'orange' },
    { id: 'conv', en: 'Everyday', te: 'నిత్య లెక్కలు', icon: 'convert', tone: 'conv' },
    { id: 'health', en: 'Health', te: 'ఆరోగ్యం', icon: 'health', tone: 'health' },
    { id: 'sci', en: 'Scientific', te: 'సైంటిఫిక్', icon: 'calc', tone: 'conv' }
  ];

  const TOOL_CATEGORY_MAP = {
    'tool-vaddi': 'money', 'tool-meter-vaddi': 'money', 'tool-emi': 'money', 'tool-car-loan': 'money',
    'tool-home-loan': 'money', 'tool-gold-loan': 'money', 'tool-flat-loan': 'money', 'tool-loan': 'money',
    'tool-mudra': 'money', 'tool-sip': 'money', 'tool-fd': 'money', 'tool-rd': 'money',
    'tool-bank-rd': 'money', 'tool-po-rd': 'money', 'tool-post-office': 'money', 'tool-ssy': 'money',
    'tool-ppf': 'money', 'tool-epf': 'money', 'tool-nps': 'money', 'tool-ppf-nps': 'money', 'tool-lumpsum': 'money', 'tool-cagr': 'money',
    'tool-stepup-sip': 'money', 'tool-swp': 'money', 'tool-hra': 'money', 'tool-gratuity': 'money',
    'tool-loan-compare': 'money', 'tool-break-even': 'money', 'tool-roi': 'money', 'tool-compound': 'money',
    'tool-chit': 'money', 'tool-margin': 'money', 'tool-discount': 'conv', 'tool-salary': 'money',
    'tool-pension': 'money', 'tool-simple-interest': 'money', 'tool-work': 'money',
    'tool-currency': 'money', 'tool-tip': 'money', 'tool-grocery': 'money', 'tool-multi-buy': 'conv',
    'tool-restaurant': 'conv', 'tool-group-split': 'conv',
    'tool-gold': 'gold', 'tool-gold-exchange': 'gold', 'tool-gold-chit': 'gold',
    'tool-gst': 'gold', 'tool-income-tax': 'gold', 'tool-inflation': 'gold', 'tool-sgb-gold': 'gold',
    'tool-dharani': 'land', 'tool-land-partition': 'land', 'tool-plot': 'land', 'tool-land-area': 'land',
    'tool-layout': 'land', 'tool-survey': 'land', 'tool-leveling': 'land', 'tool-ts-reg': 'land',
    'tool-fertilizer': 'farm', 'tool-spray': 'farm', 'tool-paddy': 'farm', 'tool-kata': 'farm',
    'tool-mirchi': 'farm', 'tool-cotton': 'farm', 'tool-tractor': 'farm', 'tool-drip': 'farm',
    'tool-borewell': 'farm', 'tool-livestock': 'farm', 'tool-dairy': 'farm', 'tool-cattle-feed': 'farm',
    'tool-house-tax': 'home', 'tool-agri-loan': 'farm', 'tool-seed-rate': 'farm', 'tool-irrigation': 'farm',
    'tool-crop-profit': 'farm', 'tool-plant-population': 'farm', 'tool-machinery-labour': 'farm',
    'tool-rythu-bharosa': 'farm', 'tool-cold-storage': 'farm', 'tool-rainwater': 'farm',
    'tool-crop-calendar': 'farm', 'tool-kusum-pump': 'farm', 'tool-compost-pit': 'farm',
    'tool-house': 'home', 'tool-fencing': 'home', 'tool-power': 'home', 'tool-appliances': 'home',
    'tool-water': 'home', 'tool-brick': 'home', 'tool-concrete': 'home', 'tool-paint': 'home',
    'tool-tile': 'home', 'tool-tiles': 'home', 'tool-plaster': 'home', 'tool-rebar': 'home',
    'tool-inverter': 'home', 'tool-electricity': 'home', 'tool-solar': 'home', 'tool-water-bill': 'home',
    'tool-ac-ton': 'home',
    'tool-calc': 'sci', 'tool-percent': 'conv', 'tool-percentage': 'conv', 'tool-words': 'conv',
    'tool-weight': 'conv', 'tool-volume': 'conv', 'tool-temp': 'conv', 'tool-data': 'conv',
    'tool-storage': 'conv', 'tool-unit': 'conv', 'tool-converter': 'conv', 'tool-speed': 'conv',
    'tool-fuel': 'conv', 'tool-fuel-economy': 'conv', 'tool-fuel-cost': 'conv', 'tool-time-diff': 'conv',
    'tool-date-calc': 'conv', 'tool-date-diff': 'conv', 'tool-password': 'conv',
    'tool-ratio': 'sci', 'tool-fraction-ratio': 'sci', 'tool-number-base': 'sci',
    'tool-cgpa': 'sci', 'tool-stats': 'sci', 'tool-geometry': 'sci', 'tool-geom': 'sci', 'tool-roman': 'sci',
    'tool-bmi': 'health', 'tool-bmr': 'health', 'tool-calorie': 'health', 'tool-health': 'health',
    'tool-water-intake': 'health', 'tool-age': 'health'
  };

  function getLang() {
    return global.STATE?.lang === 'te' ? 'te' : 'en';
  }

  function getToolCategory(toolId) {
    if (TOOL_CATEGORY_MAP[toolId]) return TOOL_CATEGORY_MAP[toolId];
    if (/farm|crop|seed|irrig|paddy|fertil|spray|kata|mirchi|cotton|tractor|drip|agri/i.test(toolId)) return 'farm';
    if (/dharani|land|plot|reg/i.test(toolId)) return 'land';
    if (/gold|silver|gst|tax/i.test(toolId)) return 'gold';
    if (/vaddi|emi|loan|sip|fd|rd|ssy|ppf|chit|salary|margin|discount|currency|interest|roi/i.test(toolId)) return 'money';
    if (/brick|concrete|paint|tile|solar|elect|water-bill|ac-ton/i.test(toolId)) return 'home';
    if (/bmi|bmr|age|date|cgpa|stats|geom|health/i.test(toolId)) return 'health';
    return 'conv';
  }

  function getToolIconName(toolId) {
    const EXACT_MAP = {
      'tool-vaddi': 'coins',
      'tool-meter-vaddi': 'zap',
      'tool-simple-interest': 'coins',
      'tool-compound': 'chart',
      'tool-chit': 'users',
      'tool-margin': 'chart',
      'tool-roi': 'chart',
      'tool-discount': 'percent',
      'tool-percent': 'percent',
      'tool-percentage': 'percent',
      'tool-gst': 'receipt',
      'tool-income-tax': 'receipt',
      'tool-salary': 'wallet',
      'tool-hra': 'home',
      'tool-gratuity': 'wallet',
      'tool-house-tax': 'scheme',
      'tool-grocery': 'shop',
      'tool-multi-buy': 'shop',
      'tool-price-compare': 'scale',
      'tool-fertilizer': 'flask',
      'tool-spray': 'sprayer',
      'tool-irrigation': 'droplet',
      'tool-drip': 'droplet',
      'tool-rainwater': 'droplet',
      'tool-water': 'droplet',
      'tool-water-bill': 'droplet',
      'tool-water-intake': 'droplet',
      'tool-water-tank': 'watertank',
      'tool-paddy': 'wheat',
      'tool-mirchi': 'chili',
      'tool-cotton': 'leaf',
      'tool-seed-rate': 'seedling',
      'tool-plant-population': 'seedling',
      'tool-crop-profit': 'chart',
      'tool-break-even': 'compare',
      'tool-rythu-bharosa': 'wheat',
      'tool-cold-storage': 'warehouse',
      'tool-dairy': 'milk',
      'tool-cattle-feed': 'milk',
      'tool-livestock': 'scale',
      'tool-borewell': 'borewell',
      'tool-kata': 'scale',
      'tool-weight': 'scale',
      'tool-gold': 'gem',
      'tool-gold-exchange': 'gold',
      'tool-gold-chit': 'gold',
      'tool-sgb-gold': 'gem',
      'tool-gold-loan': 'gem',
      'tool-dharani': 'map',
      'tool-plot': 'land',
      'tool-land-area': 'land',
      'tool-land-partition': 'partition',
      'tool-land-survey': 'compass',
      'tool-leveling': 'tractor',
      'tool-layout': 'partition',
      'tool-ts-reg': 'stamp',
      'tool-loan': 'bank',
      'tool-emi': 'bank',
      'tool-flat-loan': 'compare',
      'tool-loan-compare': 'compare',
      'tool-mudra': 'wallet',
      'tool-car-loan': 'car',
      'tool-home-loan': 'home',
      'tool-agri-loan': 'seedling',
      'tool-fd': 'piggy',
      'tool-rd': 'piggy',
      'tool-po-rd': 'bank',
      'tool-post-office': 'bank',
      'tool-ssy': 'shield',
      'tool-ppf': 'shield',
      'tool-ppf-nps': 'shield',
      'tool-epf': 'shield',
      'tool-nps': 'chart',
      'tool-sip': 'chart',
      'tool-lumpsum': 'piggy',
      'tool-cagr': 'chart',
      'tool-crop-calendar': 'calendar',
      'tool-kusum-pump': 'solar',
      'tool-compost-pit': 'seedling',
      'tool-stepup-sip': 'chart',
      'tool-swp': 'wallet',
      'tool-pension': 'shield',
      'tool-inflation': 'chart',
      'tool-tractor': 'tractor',
      'tool-machinery-labour': 'tractor',
      'tool-weather': 'weather',
      'weather': 'weather',
      'mandi': 'wheat',
      'live-agri': 'weather',
      'tool-currency': 'currency',
      'tool-electricity': 'zap',
      'tool-appliances': 'zap',
      'tool-inverter': 'zap',
      'tool-solar': 'solar',
      'tool-ac-ton': 'ac',
      'tool-brick': 'brick',
      'tool-concrete': 'brick',
      'tool-plaster': 'brick',
      'tool-rebar': 'brick',
      'tool-fencing': 'partition',
      'tool-house': 'home',
      'tool-paint': 'paint',
      'tool-tile': 'tiles',
      'tool-tiles': 'tiles',
      'tool-date-diff': 'calendar',
      'tool-time-diff': 'clock',
      'tool-work': 'clock',
      'tool-age': 'calendar',
      'tool-password': 'shield',
      'tool-calc': 'calc',
      'tool-stats': 'sigma',
      'tool-geometry': 'triangle',
      'tool-cgpa': 'grad',
      'tool-words': 'text',
      'tool-roman': 'text',
      'tool-number-base': 'binary',
      'tool-fraction-ratio': 'sigma',
      'tool-ratio': 'sigma',
      'tool-temp': 'temp',
      'tool-speed': 'speed',
      'tool-volume': 'droplet',
      'tool-data': 'cpu',
      'tool-storage': 'cpu',
      'tool-unit': 'convert',
      'tool-fuel-economy': 'fuel',
      'tool-fuel-cost': 'fuel',
      'tool-tip': 'utensils',
      'tool-restaurant': 'utensils',
      'tool-group-split': 'users',
      'tool-bmi': 'health',
      'tool-bmr': 'flame',
      'tool-calorie': 'flame',
      'tool-health': 'health'
    };
    if (EXACT_MAP[toolId]) return EXACT_MAP[toolId];
    const cat = getToolCategory(toolId);
    if (cat === 'farm') return 'leaf';
    if (cat === 'land') return 'map';
    if (cat === 'gold') return 'gem';
    if (cat === 'money') return 'rupee';
    if (cat === 'home') return 'brick';
    if (cat === 'health') return 'health';
    if (cat === 'sci') return 'sigma';
    return 'convert';
  }

  function getAllToolEntries() {
    const seen = new Set();
    const list = [];
    document.querySelectorAll('#view-dashboard .dashboard-category[data-region-group]:not(#favorites-section):not(#recent-section) .tool-card[data-open], #view-dashboard .dashboard-category[data-region-group]:not(#favorites-section):not(#recent-section) .tool-card[data-tool]').forEach((card) => {
      const id = card.getAttribute('data-open') || card.getAttribute('data-tool');
      if (!id || seen.has(id)) return;
      seen.add(id);
      const titleEl = card.querySelector('.tool-card-info h4, .tool-info h4, h4');
      const descEl = card.querySelector('.tool-card-info p, .tool-info p, p');
      const region = card.closest('.dashboard-category')?.getAttribute('data-region-group') || 'india';
      list.push({
        id,
        title: titleEl ? titleEl.textContent.trim() : id,
        desc: descEl ? descEl.textContent.trim() : '',
        region: region === 'telangana' || region === 'intl' ? region : 'india',
        searchText: global.AgroCore?.getCardSearchBlob(card) || card.textContent,
        category: getToolCategory(id),
        iconName: getToolIconName(id)
      });
    });
    return list;
  }

  function injectShellIcons() {
    if (!global.AgroIcons) return;
    document.querySelectorAll('[data-svg-icon]').forEach((el) => {
      const name = el.getAttribute('data-svg-icon');
      if (name && !el.dataset.svgRendered) {
        el.innerHTML = global.AgroIcons.render(name, { size: 19 });
        el.dataset.svgRendered = '1';
      }
    });
    document.querySelectorAll('.tool-card[data-open], .tool-card[data-tool]').forEach((card) => {
      const id = card.getAttribute('data-open') || card.getAttribute('data-tool');
      if (id && !card.getAttribute('data-cat')) {
        card.setAttribute('data-cat', getToolCategory(id));
      }
      const iconBox = card.querySelector('.tool-card-icon, .tool-icon');
      if (iconBox && !iconBox.dataset.svgInjected) {
        iconBox.innerHTML = global.AgroIcons.render(getToolIconName(id), { size: 22 });
        iconBox.classList.add('tool-svg-badge');
        iconBox.dataset.svgInjected = '1';
      }
    });
  }

  function getSavedQuickTiles() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.quickTiles);
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 6);
    } catch { /* ignore */ }
    const role = localStorage.getItem(STORAGE_KEYS.role) || 'farmer';
    return ROLE_QUICK_TILES[role] || ROLE_QUICK_TILES.farmer;
  }

  function getCardBilingual(id, fallbackTitle, fallbackDesc) {
    const card = document.querySelector(`.dashboard-category .tool-card[data-open="${id}"]`);
    const titleKey = card?.querySelector('[data-i18n]')?.getAttribute('data-i18n');
    const descKey = card?.querySelector('p[data-i18n]')?.getAttribute('data-i18n');
    const teTitle = (titleKey && global.I18N?.te?.[titleKey]) || fallbackTitle;
    const enTitle = (titleKey && global.I18N?.en?.[titleKey]) || fallbackTitle;
    const desc = (getLang() === 'te' ? (descKey && global.I18N?.te?.[descKey]) : (descKey && global.I18N?.en?.[descKey])) || fallbackDesc || '';
    return { teTitle, enTitle, desc };
  }

  function renderQuickTiles() {
    const container = document.getElementById('quick-tiles-section');
    if (!container) return;
    const lang = getLang();
    const tools = getAllToolEntries();
    const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
    const selected = getSavedQuickTiles().map((id) => byId[id]).filter(Boolean).slice(0, 6);

    const tilesHtml = selected.map((t) => {
      const iconSvg = global.AgroIcons ? global.AgroIcons.render(t.iconName, { size: 22 }) : '';
      const bi = getCardBilingual(t.id, t.title, t.desc);
      const esc = global.escapeHtml || ((s) => s);
      const title = lang === 'te' ? bi.teTitle : bi.enTitle;
      const mainTitle = SHORTCUT_LABELS[t.id]?.[lang === 'te' ? 1 : 0] || title;
      return `
        <button type="button" class="quick-tile-card popular-scroll-card" data-open-tool="${t.id}" aria-label="${esc(title)}">
          <span class="quick-tile-icon" aria-hidden="true">${iconSvg}</span>
          <span class="popular-te-title ${lang === 'te' ? 'te-main' : ''}">${esc(mainTitle)}</span>
        </button>
      `;
    }).join('');

    container.innerHTML = `
      <div class="section-head-row">
        <div>
          <h3 class="section-head-title">${lang === 'te' ? 'ప్రముఖ కాలిక్యులేటర్లు' : 'Popular Calculators'}</h3>
        </div>
        <div style="display:flex;gap:0.45rem;">
          <button type="button" class="btn-text-action" id="btn-open-quick-picker">${lang === 'te' ? 'మార్చండి' : 'Customize'}</button>
          <button type="button" class="btn-text-action" id="btn-popular-view-all">${lang === 'te' ? 'అన్నీ చూడండి' : 'View All'} →</button>
        </div>
      </div>
      <div class="quick-tiles-grid popular-scroll-row">${tilesHtml}</div>
    `;

    container.querySelectorAll('[data-open-tool]').forEach((btn) => {
      btn.addEventListener('click', () => global.openTool && global.openTool(btn.getAttribute('data-open-tool')));
    });
    document.getElementById('btn-open-quick-picker')?.addEventListener('click', openQuickTilesPicker);
    document.getElementById('btn-popular-view-all')?.addEventListener('click', () => openCategoryView('all'));
  }

  function recordRecentTool(toolId) {
    if (!toolId) return;
    try {
      const prev = JSON.parse(localStorage.getItem(STORAGE_KEYS.recentTools) || '[]');
      const next = [toolId, ...(Array.isArray(prev) ? prev.filter((x) => x !== toolId) : [])].slice(0, 3);
      localStorage.setItem(STORAGE_KEYS.recentTools, JSON.stringify(next));
      renderRecentTools();
    } catch { /* ignore */ }
  }

  function renderRecentTools() {
    const sec = document.getElementById('recent-tools-section');
    if (!sec) return;
    let ids = [];
    try {
      ids = JSON.parse(localStorage.getItem(STORAGE_KEYS.recentTools) || '[]');
    } catch { ids = []; }
    if (!Array.isArray(ids) || ids.length === 0) {
      sec.hidden = true;
      sec.innerHTML = '';
      return;
    }
    const tools = getAllToolEntries();
    const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
    const items = ids.slice(0, 3).map((id) => byId[id]).filter(Boolean);
    if (items.length === 0) {
      const lang = getLang();
      sec.hidden = false;
      sec.innerHTML = `
        <div class="section-head-row">
          <h3 class="section-head-title">${lang === 'te' ? 'ఇటీవల వాడినవి' : 'Recently Used'}</h3>
        </div>
        <div class="surface-subtle" style="padding:14px; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
          <span style="font-size:0.86rem; color:var(--muted);">${global.AgroIcons ? global.AgroIcons.render('calc', { size: 18 }) : ''} ${lang === 'te' ? 'మీరు ఇటీవల వాడిన కాలిక్యులేటర్లు ఇక్కడ కనిపిస్తాయి.' : 'Your recently used calculators will appear here.'}</span>
          <button type="button" class="btn-text-action" data-recent-open="tool-vaddi">${lang === 'te' ? 'వడ్డీ లెక్కించు →' : 'Try Vaddi Calculator →'}</button>
        </div>
      `;
      sec.querySelectorAll('[data-recent-open]').forEach((b) => {
        b.addEventListener('click', () => global.openTool && global.openTool(b.getAttribute('data-recent-open')));
      });
      return;
    }
    const lang = getLang();
    const esc = global.escapeHtml || ((s) => s);
    sec.hidden = false;
    sec.innerHTML = `
      <div class="section-head-row">
        <h3 class="section-head-title">${lang === 'te' ? 'ఇటీవల వాడినవి' : 'Recently Used'}</h3>
      </div>
      <div class="recent-3-grid">
        ${items.map((t) => `
          <button type="button" class="recent-mini-card" data-recent-open="${t.id}">
            <span class="quick-tile-icon">${global.AgroIcons ? global.AgroIcons.render(t.iconName, { size: 18 }) : ''}</span>
            <span class="recent-mini-title">${esc(t.title)}</span>
          </button>
        `).join('')}
      </div>
    `;
    sec.querySelectorAll('[data-recent-open]').forEach((b) => {
      b.addEventListener('click', () => global.openTool && global.openTool(b.getAttribute('data-recent-open')));
    });
  }

  function openQuickTilesPicker() {
    const modal = document.getElementById('quick-tiles-modal');
    const body = document.getElementById('quick-tiles-picker-body');
    if (!modal || !body) return;
    const selected = new Set(getSavedQuickTiles());
    const tools = getAllToolEntries();

    body.innerHTML = `
      <p style="margin:0 0 0.75rem;color:var(--text-secondary);font-size:0.9rem;">Select up to 6 calculators to pin on your Home Quick Access grid:</p>
      <div class="cat-filter-chips" style="flex-wrap:wrap;max-height:52vh;overflow-y:auto;">
        ${tools.map((t) => `
          <button type="button" class="cat-filter-chip ${selected.has(t.id) ? 'active' : ''}" data-pick-id="${t.id}">
            ${selected.has(t.id) ? '✓ ' : ''}${global.escapeHtml ? global.escapeHtml(t.title) : t.title}
          </button>
        `).join('')}
      </div>
      <div style="margin-top:1rem;display:flex;justify-content:flex-end;gap:0.6rem;">
        <button type="button" class="btn-text-action" id="btn-save-quick-tiles" style="background:var(--primary);color:#fff;border-color:var(--primary);">Save Quick Tiles</button>
      </div>
    `;

    body.querySelectorAll('[data-pick-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-pick-id');
        if (selected.has(id)) {
          selected.delete(id);
          btn.classList.remove('active');
          btn.textContent = btn.textContent.replace(/^✓\s*/, '');
        } else if (selected.size < 6) {
          selected.add(id);
          btn.classList.add('active');
          btn.textContent = '✓ ' + btn.textContent;
        } else {
          global.AgroLegacy?.showToast?.('Maximum 6 quick tiles allowed. Uncheck one first.');
        }
      });
    });

    document.getElementById('btn-save-quick-tiles')?.addEventListener('click', () => {
      const arr = Array.from(selected).slice(0, 6);
      if (arr.length > 0) {
        localStorage.setItem(STORAGE_KEYS.quickTiles, JSON.stringify(arr));
        renderQuickTiles();
      }
      modal.style.display = 'none';
    });

    modal.style.display = 'flex';
  }

  function renderCategoryCards() {
    const container = document.getElementById('category-tiles-section');
    if (!container) return;
    const lang = getLang();
    const tools = getAllToolEntries();
    const counts = {};
    tools.forEach((t) => { counts[t.category] = (counts[t.category] || 0) + 1; });

    const cardsHtml = CATEGORIES.map((cat) => {
      const iconSvg = global.AgroIcons ? global.AgroIcons.render(cat.icon, { size: 22 }) : '';
      const title = lang === 'te' ? cat.te : cat.en;
      const cnt = counts[cat.id] || 0;
      return `
        <button type="button" class="cat-nav-card cat-tone-${cat.tone}" data-cat-open="${cat.id}">
          <span class="cat-nav-icon">${iconSvg}</span>
          <span class="cat-nav-meta">
            <span class="cat-nav-title ${lang === 'te' ? 'te-main' : ''}">${title}</span>
            <div class="cat-nav-count">${cnt} ${lang === 'te' ? 'కాలిక్యులేటర్లు' : 'calculators'}</div>
          </span>
        </button>
      `;
    }).join('');

    container.innerHTML = `
      <div class="section-head-row" style="margin-bottom:0.75rem;">
        <h3 class="section-head-title">${lang === 'te' ? 'విభాగాల వారీగా' : 'Browse by Category'}</h3>
        <span class="signature-count">${getAllToolEntries().length} ${lang === 'te' ? 'కాలిక్యులేటర్లు' : 'calculators'}</span>
        <button type="button" class="btn-text-action" id="btn-cat-open-all">${lang === 'te' ? 'అన్ని కాలిక్యులేటర్లు' : 'All Calculators'} →</button>
      </div>
      <div class="category-tiles-grid">${cardsHtml}</div>
    `;

    container.querySelectorAll('[data-cat-open]').forEach((btn) => {
      btn.addEventListener('click', () => openCategoryView(btn.getAttribute('data-cat-open')));
    });
    document.getElementById('btn-cat-open-all')?.addEventListener('click', () => openCategoryView('all'));
  }

  function setActiveNav(tabKey) {
    const key = tabKey === 'live-agri' ? 'weather' : tabKey;
    document.querySelectorAll('.app-sidebar .sidebar-link, .bottom-nav .nav-item').forEach((button) => {
      const target = button.dataset.open === 'tool-calc' ? 'calc'
        : button.id === 'sidebar-favorites-btn' ? 'favorites' : button.dataset.sideNav || button.dataset.nav;
      const active = target === key || (target === 'tools' && (key === 'all-tools' || key === 'favorites'));
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }

  let activeRegionFilter = 'all';
  let activeCatFilter = 'all';
  let activeModuleFilter = 'all';
  let activeSortAz = false;
  let dirSearchQuery = '';
  let dirPageLimit = 18;

  function openCategoryView(catId, moduleFilter = null) {
    activeModuleFilter = moduleFilter || 'all';
    activeCatFilter = catId || 'all';
    dirPageLimit = 18;
    const dash = document.getElementById('view-dashboard');
    if (dash) {
      dash.classList.add('is-directory-mode');
      dash.classList.remove('is-searching');
    }
    setActiveNav(catId === 'favorites' ? 'favorites' : 'all-tools');
    const view = document.getElementById('category-tools-view');
    if (!view) return;
    renderCategoryToolsView();
    view.style.display = 'block';
    global.scrollTo?.({ top: 0, behavior: 'instant' });
    view.querySelector('#directory-title')?.focus({ preventScroll: true });
  }

  function renderCategoryToolsView() {
    const view = document.getElementById('category-tools-view');
    if (!view) return;
    const lang = getLang();
    const isTe = lang === 'te';
    const tools = getAllToolEntries();
    let favIds = [];
    let recentIds = [];
    try {
      favIds = typeof global.getFavorites === 'function'
        ? global.getFavorites()
        : JSON.parse(localStorage.getItem('omni_favorites') || localStorage.getItem('omni_favs') || '[]');
    } catch {}
    try { recentIds = JSON.parse(localStorage.getItem(STORAGE_KEYS.recentTools) || '[]'); } catch {}

    document.querySelectorAll('#section-split-bar [data-split]').forEach((button) => {
      const selected = document.getElementById('view-dashboard')?.classList.contains('is-directory-mode') && button.dataset.split === activeModuleFilter;
      button.setAttribute('aria-pressed', String(selected));
    });

    let filtered = tools.slice();
    const farmerTools = global.AgroCore?.FARMER_TOOL_IDS;
    if (farmerTools && activeModuleFilter !== 'all') {
      filtered = filtered.filter((tool) => farmerTools.has(tool.id) === (activeModuleFilter === 'farmer'));
    }
    if (activeRegionFilter !== 'all') {
      filtered = filtered.filter((t) => t.region === activeRegionFilter);
    }
    if (activeCatFilter === 'favorites') {
      const fSet = new Set(favIds);
      filtered = filtered.filter((t) => fSet.has(t.id));
    } else if (activeCatFilter === 'recent') {
      const rSet = new Set(recentIds);
      filtered = filtered.filter((t) => rSet.has(t.id));
    } else if (activeCatFilter !== 'all') {
      filtered = filtered.filter((t) => t.category === activeCatFilter);
    }

    if (dirSearchQuery.trim()) {
      const q = dirSearchQuery.toLowerCase().trim();
      const matches = global.AgroCore?.matchesSearch || ((text, query) => text.toLowerCase().includes(query));
      filtered = filtered.filter((t) => matches(t.searchText, q));
    }

    if (activeSortAz) filtered.sort((a, b) => a.title.localeCompare(b.title));

    const regionTabsHtml = [
      { id: 'all', label: lang === 'te' ? 'అన్నీ (All)' : 'All Tools' },
      { id: 'telangana', label: lang === 'te' ? 'తెలంగాణ & రైతు' : 'Telangana & Farm' },
      { id: 'india', label: lang === 'te' ? 'భారతదేశం' : 'All-India' },
      { id: 'intl', label: lang === 'te' ? 'యూనివర్సల్' : 'Universal' }
    ].map((r) => `<button type="button" class="dir-region-tab ${activeRegionFilter === r.id ? 'active' : ''}" aria-pressed="${activeRegionFilter === r.id}" data-region-tab="${r.id}">${r.label}</button>`).join('');

    const chipsHtml = [
      { id: 'all', label: lang === 'te' ? 'అన్ని విభాగాలు' : 'All Categories' },
      { id: 'favorites', label: lang === 'te' ? 'ఇష్టమైనవి' : 'Favourites' },
      { id: 'recent', label: lang === 'te' ? 'ఇటీవలి' : 'Recently Used' },
      ...CATEGORIES.map((c) => ({ id: c.id, label: lang === 'te' ? c.te : c.en }))
    ].map((c) => `<button type="button" class="cat-filter-chip ${activeCatFilter === c.id ? 'active' : ''}" aria-pressed="${activeCatFilter === c.id}" data-cat-chip="${c.id}">${c.label}</button>`).join('');

    const visibleSlice = filtered.slice(0, dirPageLimit);
    const favSet = new Set(favIds);
    const cardsHtml = visibleSlice.length ? visibleSlice.map((t) => {
      const iconSvg = global.AgroIcons ? global.AgroIcons.render(t.iconName, { size: 22 }) : '';
      const escTitle = global.escapeHtml ? global.escapeHtml(t.title) : t.title;
      const escDesc = global.escapeHtml ? global.escapeHtml(t.desc) : t.desc;
      const isFav = favSet.has(t.id);
      return `
        <div class="tool-card" data-open="${t.id}" data-tool="${t.id}" data-cat="${t.category}" role="button" tabindex="0">
          <div class="tool-card-icon tool-svg-badge" data-cat="${t.category}">${iconSvg}</div>
          <div class="tool-card-info tool-info">
            <h4>${escTitle}</h4>
            <p>${escDesc}</p>
          </div>
          <button type="button" class="card-fav-btn ${isFav ? 'is-fav' : ''}" data-fav-toggle="${t.id}" aria-label="${isFav ? 'Remove favorite' : 'Add favorite'}" title="${isFav ? 'Starred (Click to remove)' : 'Star this tool'}">${isFav ? '★' : '☆'}</button>
        </div>
      `;
    }).join('') : `<div style="padding:1.25rem;color:var(--text-muted);">${lang === 'te' ? 'కాలిక్యులేటర్లు కనుగొనబడలేదు.' : 'No matching calculators found.'}</div>`;

    const hasMore = filtered.length > dirPageLimit;
    view.innerHTML = `
      <div class="cat-view-toolbar">
        <div class="dir-heading-row">
          <h1 id="directory-title" tabindex="-1">${isTe ? 'కాలిక్యులేటర్లు' : 'Calculators'}</h1>
          <button type="button" class="btn-text-action dir-home-back" id="btn-close-cat-view">← ${isTe ? 'హోమ్' : 'Home'}</button>
        </div>
        <div class="dir-search-row">
          <label for="dir-search-input">${isTe ? 'కాలిక్యులేటర్లను వెతకండి' : 'Search calculators'}</label>
          <input type="search" id="dir-search-input" class="form-control" autocomplete="off" value="${global.escapeHtml(dirSearchQuery)}" placeholder="${isTe ? 'ఉదా: వడ్డీ' : 'e.g. Vaddi or వడ్డీ'}">
          <button type="button" class="btn-text-action" id="btn-toggle-az" aria-pressed="${activeSortAz}">${isTe ? 'పేరు ప్రకారం' : 'Sort A–Z'}</button>
          <button type="button" class="btn-text-action" id="btn-reset-dir-filters">${isTe ? 'ఫిల్టర్లు తీసివేయండి' : 'Clear filters'}</button>
        </div>
        <div class="dir-region-tabs" role="group" aria-label="${isTe ? 'ప్రాంతం' : 'Region'}">${regionTabsHtml}</div>
        <div class="cat-filter-chips" role="group" aria-label="${isTe ? 'విభాగం' : 'Category'}">${chipsHtml}</div>
        <p class="dir-result-count" role="status">${filtered.length} ${isTe ? 'కాలిక్యులేటర్లు' : (filtered.length === 1 ? 'calculator' : 'calculators')}</p>
      </div>
      <div class="tools-grid">${cardsHtml}</div>
      ${hasMore ? `<div style="display:flex;justify-content:center;margin-top:1rem;"><button type="button" class="btn-text-action" id="btn-dir-load-more">${lang === 'te' ? `మరిన్ని చూడండి (${filtered.length - dirPageLimit} మిగిలి ఉన్నాయి)` : `Show More (${filtered.length - dirPageLimit} remaining)`}</button></div>` : ''}
    `;

    document.getElementById('btn-close-cat-view')?.addEventListener('click', () => {
      document.getElementById('brand-home-btn')?.click();
    });
    view.querySelectorAll('[data-region-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        activeRegionFilter = tab.getAttribute('data-region-tab') || 'all';
        dirPageLimit = 18;
        renderCategoryToolsView();
        view.querySelector('.dir-region-tab[aria-pressed="true"]')?.focus({ preventScroll: true });
      });
    });
    const updateQuery = (event) => {
      const input = event.target;
      if (event.isComposing || dirSearchQuery === input.value) return;
      dirSearchQuery = input.value;
      const selection = [input.selectionStart, input.selectionEnd];
      dirPageLimit = 18;
      renderCategoryToolsView();
      const inp = document.getElementById('dir-search-input');
      inp?.focus({ preventScroll: true });
      inp?.setSelectionRange(...selection);
    };
    document.getElementById('dir-search-input')?.addEventListener('input', updateQuery);
    document.getElementById('dir-search-input')?.addEventListener('compositionend', updateQuery);
    document.getElementById('btn-reset-dir-filters')?.addEventListener('click', () => {
      dirSearchQuery = '';
      activeModuleFilter = 'all';
      activeRegionFilter = 'all';
      activeCatFilter = 'all';
      activeSortAz = false;
      dirPageLimit = 18;
      renderCategoryToolsView();
      view.querySelector('#dir-search-input')?.focus();
    });
    document.getElementById('dir-search-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const firstCard = view.querySelector('.tool-card[data-open]');
        if (firstCard) {
          e.preventDefault();
          const id = firstCard.getAttribute('data-open');
          if (id && typeof global.openTool === 'function') global.openTool(id);
        }
      }
    });
    document.getElementById('btn-dir-load-more')?.addEventListener('click', () => {
      const nextIndex = dirPageLimit;
      dirPageLimit += 18;
      renderCategoryToolsView();
      view.querySelectorAll('.tool-card[data-tool]')[nextIndex]?.focus();
    });
    document.getElementById('btn-toggle-az')?.addEventListener('click', () => {
      activeSortAz = !activeSortAz;
      renderCategoryToolsView();
      view.querySelector('#btn-toggle-az')?.focus({ preventScroll: true });
    });
    view.querySelectorAll('[data-cat-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        activeCatFilter = chip.getAttribute('data-cat-chip');
        dirPageLimit = 18;
        renderCategoryToolsView();
        view.querySelector('.cat-filter-chip[aria-pressed="true"]')?.focus({ preventScroll: true });
      });
    });
    view.querySelectorAll('[data-fav-toggle]').forEach((star) => {
      star.addEventListener('click', (e) => {
        e.stopPropagation();
        const tid = star.getAttribute('data-fav-toggle');
        if (tid && typeof global.toggleFavorite === 'function') {
          global.toggleFavorite(tid);
          renderCategoryToolsView();
          const updated = Array.from(view.querySelectorAll('[data-fav-toggle]')).find((button) => button.dataset.favToggle === tid);
          (updated || view.querySelector('#dir-search-input'))?.focus({ preventScroll: true });
        }
      });
    });
    view.querySelectorAll('.tool-card[data-tool]').forEach((card) => {
      card.addEventListener('keydown', (e) => {
        if (e.target === card && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          global.openTool && global.openTool(card.getAttribute('data-tool'));
        }
      });
    });
  }

  function applyThemeMode(mode) {
    const valid = ['light', 'dark', 'amoled', 'sunlight'].includes(mode) ? mode : 'light';
    localStorage.setItem(STORAGE_KEYS.themeMode, valid);
    document.documentElement.setAttribute('data-theme', valid);
    const isDark = valid === 'dark' || valid === 'amoled';
    document.body.classList.toggle('dark-theme', isDark);
    document.body.classList.toggle('light-theme', !isDark);
    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      const selected = btn.getAttribute('data-theme-choice') === valid;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });
  }

  function applyFontScale(scale) {
    const clamped = Math.max(0.88, Math.min(1.24, Math.round(scale * 100) / 100));
    localStorage.setItem(STORAGE_KEYS.fontScale, String(clamped));
    document.documentElement.style.setProperty('--font-scale', String(clamped));
    const lbl = document.getElementById('lbl-font-scale');
    if (lbl) lbl.textContent = `${Math.round(clamped * 100)}%`;
  }

  let settingsTrigger = null;

  function toggleSettings(trigger) {
    const sheet = document.getElementById('settings-sheet');
    if (!sheet) return;
    if (sheet.style.display !== 'none') {
      closeSettings();
      return;
    }
    settingsTrigger = trigger;
    sheet.style.display = 'flex';
    trigger?.setAttribute('aria-expanded', 'true');
    document.getElementById('btn-settings-close')?.focus();
  }

  function closeSettings(restoreFocus = true) {
    const sheet = document.getElementById('settings-sheet');
    if (!sheet || sheet.style.display === 'none') return false;
    sheet.style.display = 'none';
    settingsTrigger?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) settingsTrigger?.focus();
    settingsTrigger = null;
    return true;
  }

  function initSettingsSheet() {
    const sheet = document.getElementById('settings-sheet');
    const headerTriggers = document.querySelectorAll('#btn-settings-open, #sidebar-settings-btn, [data-nav="more"]');
    headerTriggers.forEach((button) => {
      button.setAttribute('aria-controls', 'settings-sheet');
      button.setAttribute('aria-expanded', 'false');
      if (button.dataset.nav !== 'more') button.addEventListener('click', () => toggleSettings(button));
    });
    document.getElementById('btn-settings-close')?.addEventListener('click', () => closeSettings());

    const savedTheme = localStorage.getItem(STORAGE_KEYS.themeMode) || (document.body.classList.contains('dark-theme') ? 'dark' : 'light');
    applyThemeMode(savedTheme);
    document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
      btn.addEventListener('click', () => applyThemeMode(btn.getAttribute('data-theme-choice')));
    });

    const savedScale = parseFloat(localStorage.getItem(STORAGE_KEYS.fontScale) || '1') || 1;
    applyFontScale(savedScale);
    document.getElementById('btn-font-dec')?.addEventListener('click', () => {
      applyFontScale((parseFloat(localStorage.getItem(STORAGE_KEYS.fontScale) || '1') || 1) - 0.06);
    });
    document.getElementById('btn-font-inc')?.addEventListener('click', () => {
      applyFontScale((parseFloat(localStorage.getItem(STORAGE_KEYS.fontScale) || '1') || 1) + 0.06);
    });

    document.getElementById('btn-customize-quick-tiles')?.addEventListener('click', () => {
      closeSettings(false);
      openQuickTilesPicker();
    });
    document.getElementById('btn-replay-onboarding')?.addEventListener('click', () => {
      closeSettings(false);
      showOnboarding(1);
    });
    sheet?.querySelectorAll('[data-platform], [data-open-news], #history-toggle-btn, #palette-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', () => closeSettings(false));
    });
    document.getElementById('btn-quick-tiles-close')?.addEventListener('click', () => {
      const m = document.getElementById('quick-tiles-modal');
      if (m) m.style.display = 'none';
    });

    // Full JSON Backup & Restore in Settings
    const sheetBody = sheet?.querySelector('.settings-sheet-body') || sheet?.querySelector('.settings-sheet') || sheet;
    if (sheetBody && !document.getElementById('btn-json-backup')) {
      const backupWrap = document.createElement('div');
      backupWrap.className = 'settings-group settings-backup';
      backupWrap.innerHTML = `
        <h4 class="settings-label" data-en="Device backup" data-te="పరికర బ్యాకప్">Device backup</h4>
        <button type="button" class="settings-chip" id="btn-json-backup" data-en="Export JSON backup" data-te="JSON బ్యాకప్ ఎగుమతి">Export JSON backup</button>
        <label class="settings-file"><span data-en="Restore JSON backup" data-te="JSON బ్యాకప్ పునరుద్ధరణ">Restore JSON backup</span>
          <input type="file" id="inp-json-restore" accept="application/json,.json">
        </label>
      `;
      sheetBody.appendChild(backupWrap);

      document.getElementById('btn-json-backup')?.addEventListener('click', () => {
        const dump = { exportedAt: new Date().toISOString(), app: 'AgroCalc', data: {} };
        BACKUP_KEYS.forEach((k) => {
          try {
            const raw = localStorage.getItem(k);
            if (raw !== null) dump.data[k] = raw;
          } catch {}
        });
        const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `agrocalc_backup_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        global.AgroLegacy?.showToast?.('✓ JSON backup downloaded.');
      });

      document.getElementById('inp-json-restore')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          if (file.size > 5 * 1024 * 1024) throw new Error('Backup is too large.');
          const text = await file.text();
          const parsed = JSON.parse(text);
          const payload = parsed?.data ?? parsed;
          if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Invalid backup.');
          const keys = BACKUP_KEYS.filter((key) => Object.hasOwn(payload, key));
          if (!keys.length || keys.some((key) => typeof payload[key] !== 'string' || (BACKUP_LISTS.has(key)
            ? !Array.isArray(JSON.parse(payload[key])) : !BACKUP_SETTINGS[key].test(payload[key])))) {
            throw new Error('Invalid backup values.');
          }
          const confirmText = getLang() === 'te' ? 'ఈ బ్యాకప్‌లో ఉన్న రికార్డులతో ప్రస్తుత రికార్డులను మార్చాలా?' : 'Replace current records with the records in this backup?';
          if (!global.confirm(confirmText)) return;
          const previous = new Map(keys.map((key) => [key, localStorage.getItem(key)]));
          try {
            for (const key of keys) localStorage.setItem(key, payload[key]);
          } catch (error) {
            for (const [key, value] of previous) {
              if (value === null) localStorage.removeItem(key);
              else localStorage.setItem(key, value);
            }
            throw error;
          }
          global.AgroLegacy?.showToast?.('✓ Backup restored! Reloading...');
          setTimeout(() => global.location?.reload(), 600);
        } catch {
          global.AgroLegacy?.showToast?.('⚠️ Invalid JSON backup file.');
        } finally {
          e.target.value = '';
        }
      });
    }
  }

  function initSidebarNav() {
    document.querySelectorAll('[data-side-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-side-nav');
        document.querySelectorAll('[data-side-nav]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (target === 'home') {
          const catView = document.getElementById('category-tools-view');
          if (catView) catView.style.display = 'none';
          document.getElementById('brand-home-btn')?.click();
        } else if (target === 'all-tools') {
          document.getElementById('brand-home-btn')?.click();
          openCategoryView('all');
        } else if (target === 'calc') {
          global.openTool && global.openTool('tool-calc');
        } else if (target === 'news') {
          document.getElementById('pill-news')?.click();
        } else {
          global.openPlatformSection && global.openPlatformSection(target);
        }
      });
    });
    document.getElementById('sidebar-home-btn')?.addEventListener('click', () => document.getElementById('brand-home-btn')?.click());
    document.getElementById('sidebar-history-btn')?.addEventListener('click', () => document.getElementById('history-toggle-btn')?.click());
    document.getElementById('sidebar-favorites-btn')?.addEventListener('click', () => {
      document.getElementById('brand-home-btn')?.click();
      setTimeout(() => openCategoryView('favorites'), 20);
    });

    // Ask AgroCalc keyword/regex matcher (only prefills fields, never computes results itself)
    const parseAndPrefillAsk = (rawText) => {
      const q = String(rawText || '').trim();
      if (!q) return;
      const lower = q.normalize('NFKC').toLowerCase()
        .replace(/[౦-౯]/g, (digit) => String(digit.charCodeAt(0) - 0x0C66))
        .replace(/(?<=\d),(?=\d)/g, '');
      const status = document.getElementById('ask-agro-status');
      if (status) status.textContent = '';
      const number = '(-?\\d+(?:\\.\\d+)?)';
      const units = { lakh: 100000, lac: 100000, crore: 10000000, cr: 10000000, thousand: 1000, k: 1000, 'లక్ష': 100000, 'కోటి': 10000000 };
      const amountOf = (value, unit) => Number(value) * (units[unit] || 1);
      const amount = lower.match(new RegExp('^\\s*₹?\\s*' + number + '\\s*(lakhs?|lacs?|crores?|cr\\b|thousand|k\\b|లక్షలు|లక్ష|కోట్లు|కోటి)?'));
      const principal = amount ? amountOf(amount[1], ({ 'లక్షలు': 'లక్ష', 'కోట్లు': 'కోటి' })[amount[2]] || amount[2]?.replace(/s$/, '')) : NaN;
      const set = (id, value) => {
        const field = document.getElementById(id);
        if (field) field.value = String(value);
        return field;
      };
      const notice = (en, te) => {
        if (status) status.textContent = getLang() === 'te' ? te : en;
      };

      if (/vaddi|interest|వడ్డీ/.test(lower)) {
        const rate = lower.match(new RegExp(number + '\\s*(?:rupees?|rs\\.?|రూపాయలు)'));
        const months = lower.match(new RegExp(number + '\\s*(?:months?\\b|నెలలు|నెల)'));
        const monthlyRate = Number(rate?.[1]);
        const duration = Number(months?.[1]);
        if (!(principal > 0 && Number.isFinite(principal) && monthlyRate > 0 && monthlyRate <= 10 && duration > 0 && Number.isSafeInteger(duration))) {
          notice('Enter the principal, rupees of interest per ₹100 per month, and whole months. Example: 50000 ki 2 rupees vaddi 8 months.',
            'అసలు, నెలకు ₹100కి వడ్డీ రూపాయలు, పూర్తి నెలల సంఖ్య నమోదు చేయండి.');
          return;
        }
        global.openTool?.('tool-vaddi');
        const pEl = set('v-p', principal);
        set('v-r', monthlyRate);
        const mode = set('v-mode', 'direct');
        mode?.dispatchEvent(new Event('change', { bubbles: true }));
        set('v-m-direct', duration);
        pEl?.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      if (/\b(?:emi|loan)\b|రుణ/.test(lower)) {
        const rate = lower.match(new RegExp(number + '\\s*(?:%|percent\\b|శాతం)'));
        const tenure = lower.match(new RegExp(number + '\\s*(?:years?\\b|yrs?\\b|సంవత్సరాలు|ఏళ్లు)'));
        const annualRate = Number(rate?.[1]);
        const years = Number(tenure?.[1]);
        if (!(principal > 0 && Number.isFinite(principal) && annualRate >= 0 && annualRate <= 100 && years > 0 && years <= 50 && Number.isInteger(years))) {
          notice('Enter loan amount, annual interest percent and whole years. Example: 2 lakhs loan 12 percent 3 years EMI.',
            'రుణ మొత్తం, వార్షిక వడ్డీ శాతం, పూర్తి సంవత్సరాల సంఖ్య నమోదు చేయండి.');
          return;
        }
        global.openTool?.('tool-loan');
        set('ln-a', principal);
        set('ln-r', annualRate);
        set('ln-y', years);
        set('ln-extra', 0);
        return;
      }
      if (/gunth|gunta|gaja|acre|dharani|land|గుంట|గజ|ఎకర/.test(lower)) {
        const source = lower.match(new RegExp(number + '\\s*(acre[s]?|gunth?as?|gajam|gajalu|gaja|ఎకరాలు|ఎకరం|గుంటలు|గుంట|గజాలు|గజం)'));
        if (!source || !(Number(source[1]) > 0 && Number.isFinite(Number(source[1])))) {
          notice('Enter a positive area and its current unit. Example: 1 acre in guntas.',
            'ధనాత్మక విస్తీర్ణం మరియు దాని యూనిట్ నమోదు చేయండి. ఉదాహరణకు 1 ఎకరం గుంటల్లో.');
          return;
        }
        global.openTool?.('tool-dharani');
        set('dh-val', Number(source[1]));
        set('dh-unit', /acre|ఎకర/.test(source[2]) ? 'acre' : /gaja|గజ/.test(source[2]) ? 'gajam' : 'gunta');
        set('dh-rate', '');
        return;
      }
      if (/gold|silver|jewel|బంగార/.test(lower)) { global.openTool?.('tool-gold'); return; }
      if (/paddy|rice|వరి/.test(lower)) { global.openTool?.('tool-paddy'); return; }
      if (/fert|urea|dap|ఎరువ/.test(lower)) { global.openTool?.('tool-fertilizer'); return; }
      if (/cheap|compare|value|పోలిక|చవక/.test(lower)) { global.openTool?.('tool-price-compare'); return; }
      if (/weather|rain|వాతావరణ/.test(lower)) { global.openPlatformSection?.('weather'); return; }
      if (/mandi|cotton|mirchi|మండి/.test(lower)) { global.openPlatformSection?.('mandi'); return; }
      const searchInp = document.getElementById('tool-search');
      if (searchInp) {
        searchInp.value = q;
        searchInp.dispatchEvent(new Event('input', { bubbles: true }));
        searchInp.focus();
      }
    };

    document.querySelectorAll('#section-split-bar [data-split]').forEach((button) => {
      button.addEventListener('click', () => {
        activeRegionFilter = 'all';
        dirSearchQuery = '';
        openCategoryView('all', button.dataset.split);
      });
    });

    const askInput = document.getElementById('ask-agro-input');
    if (askInput) {
      const syncAskPlaceholder = () => {
        askInput.placeholder = getLang() === 'te' ? 'ఉదా: 2 రూపాయల వడ్డీ' : 'e.g. 2 rupees vaddi';
      };
      syncAskPlaceholder();
      new MutationObserver(syncAskPlaceholder).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    }
    document.getElementById('ask-agro-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      parseAndPrefillAsk(document.getElementById('ask-agro-input')?.value);
    });
    document.querySelectorAll('[data-ask-sample]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sample = btn.getAttribute('data-ask-sample') || '';
        const inp = document.getElementById('ask-agro-input');
        if (inp) inp.value = sample;
        parseAndPrefillAsk(sample);
      });
    });

    // Keep directory view closed on initial Home load (opens as dedicated App Screen via Calculators tab/category)
    const catView = document.getElementById('category-tools-view');
    if (catView) {
      renderCategoryToolsView();
      catView.style.display = 'none';
    }
    document.querySelectorAll('[data-open-news]').forEach((btn) => {
      btn.addEventListener('click', () => document.getElementById('pill-news')?.click());
    });

    const sidebar = document.getElementById('app-sidebar');
    const collapseBtn = document.getElementById('sidebar-collapse-btn');
    if (sidebar && localStorage.getItem('agrocalc_sidebar_collapsed') === '1') {
      sidebar.classList.add('collapsed');
    }
    collapseBtn?.addEventListener('click', () => {
      if (!sidebar) return;
      const isCollapsed = sidebar.classList.toggle('collapsed');
      localStorage.setItem('agrocalc_sidebar_collapsed', isCollapsed ? '1' : '0');
    });

    document.getElementById('header-theme-btn')?.addEventListener('click', () => {
      const cur = localStorage.getItem(STORAGE_KEYS.themeMode) || 'light';
      applyThemeMode(cur === 'dark' ? 'light' : 'dark');
    });
  }

  function initRecentSearches() {
    const input = document.getElementById('tool-search');
    const box = document.getElementById('search-autocomplete');
    if (!input || !box) return;

    function getRecent() {
      try {
        const arr = JSON.parse(localStorage.getItem(STORAGE_KEYS.recentSearches) || '[]');
        return Array.isArray(arr) ? arr.slice(0, 5) : [];
      } catch { return []; }
    }
    function pushRecent(q) {
      const clean = String(q || '').trim();
      if (clean.length < 2) return;
      const next = [clean, ...getRecent().filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
      localStorage.setItem(STORAGE_KEYS.recentSearches, JSON.stringify(next));
    }

    input.addEventListener('focus', () => {
      if (input.value.trim()) return;
      const rec = getRecent();
      if (!rec.length) return;
      box.innerHTML = `<div class="search-recent-row">${rec.map((r) => `<button type="button" class="search-recent-chip">${global.escapeHtml ? global.escapeHtml(r) : r}</button>`).join('')}</div>`;
      box.style.display = 'block';
      box.querySelectorAll('.search-recent-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          input.value = chip.textContent;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
      });
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && input.value.trim()) pushRecent(input.value);
    });
  }

  function showOnboarding(step) {
    const modal = document.getElementById('onboarding-modal');
    const body = document.getElementById('onboarding-body');
    if (!modal || !body) return;
    const s = step || 1;
    const role = localStorage.getItem(STORAGE_KEYS.role) || 'farmer';

    const dots = `<div class="onboarding-steps-bar">
      <div class="onboarding-step-dot ${s >= 1 ? 'active' : ''}"></div>
      <div class="onboarding-step-dot ${s >= 2 ? 'active' : ''}"></div>
      <div class="onboarding-step-dot ${s >= 3 ? 'active' : ''}"></div>
    </div>`;

    if (s === 1) {
      body.innerHTML = `${dots}
        <h4>1. Choose Your Language / భాషను ఎంచుకోండి</h4>
        <div class="onboarding-role-grid">
          <button type="button" class="onboarding-role-card ${getLang() === 'en' ? 'active' : ''}" data-onb-lang="en">🇬🇧 English</button>
          <button type="button" class="onboarding-role-card ${getLang() === 'te' ? 'active' : ''}" data-onb-lang="te">🇮🇳 తెలుగు (Telugu)</button>
        </div>
        <div style="display:flex;justify-content:flex-end;">
          <button type="button" class="btn-text-action" id="btn-onb-next" style="background:var(--primary);color:#fff;border-color:var(--primary);">Next →</button>
        </div>`;
      body.querySelectorAll('[data-onb-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          const target = b.getAttribute('data-onb-lang');
          if (global.applyLang && getLang() !== target) global.applyLang(target);
          showOnboarding(1);
        });
      });
      document.getElementById('btn-onb-next')?.addEventListener('click', () => showOnboarding(2));
    } else if (s === 2) {
      body.innerHTML = `${dots}
        <h4>2. Personalize Your 6 Quick Tiles</h4>
        <div class="onboarding-role-grid">
          <button type="button" class="onboarding-role-card ${role === 'farmer' ? 'active' : ''}" data-onb-role="farmer">🌾 Farmer</button>
          <button type="button" class="onboarding-role-card ${role === 'shop' ? 'active' : ''}" data-onb-role="shop">🏪 Shop Owner</button>
          <button type="button" class="onboarding-role-card ${role === 'student' ? 'active' : ''}" data-onb-role="student">🎓 Student / Home</button>
        </div>
        <div style="display:flex;justify-content:space-between;">
          <button type="button" class="btn-text-action" id="btn-onb-prev">← Back</button>
          <button type="button" class="btn-text-action" id="btn-onb-next" style="background:var(--primary);color:#fff;border-color:var(--primary);">Next →</button>
        </div>`;
      body.querySelectorAll('[data-onb-role]').forEach((b) => {
        b.addEventListener('click', () => {
          const r = b.getAttribute('data-onb-role');
          localStorage.setItem(STORAGE_KEYS.role, r);
          localStorage.setItem(STORAGE_KEYS.quickTiles, JSON.stringify(ROLE_QUICK_TILES[r] || ROLE_QUICK_TILES.farmer));
          renderQuickTiles();
          showOnboarding(2);
        });
      });
      document.getElementById('btn-onb-prev')?.addEventListener('click', () => showOnboarding(1));
      document.getElementById('btn-onb-next')?.addEventListener('click', () => showOnboarding(3));
    } else {
      body.innerHTML = `${dots}
        <h4>3. Works Offline Everywhere</h4>
        <p style="color:var(--text-secondary);font-size:0.92rem;line-height:1.5;">All 101 calculators and My Farm records work without internet. You can install AgroCalc on your home screen from your browser menu anytime.</p>
        <div style="display:flex;justify-content:space-between;margin-top:1rem;">
          <button type="button" class="btn-text-action" id="btn-onb-prev">← Back</button>
          <button type="button" class="btn-text-action" id="btn-onb-done" style="background:var(--primary);color:#fff;border-color:var(--primary);">Start Using AgroCalc ✓</button>
        </div>`;
      document.getElementById('btn-onb-prev')?.addEventListener('click', () => showOnboarding(2));
      document.getElementById('btn-onb-done')?.addEventListener('click', () => {
        localStorage.setItem(STORAGE_KEYS.onboarded, '1');
        modal.style.display = 'none';
      });
    }
    modal.style.display = 'flex';
  }

  function numberToIndianWords(num) {
    const n = Math.floor(Math.abs(Number(num) || 0));
    if (!Number.isFinite(n) || n < 1000) return '';
    if (n >= 1e9) return '';
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
      'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = (v) => (v < 20 ? ones[v] : `${tens[Math.floor(v / 10)]}${v % 10 ? ' ' + ones[v % 10] : ''}`.trim());
    const three = (v) => {
      const h = Math.floor(v / 100);
      const r = v % 100;
      return `${h ? ones[h] + ' Hundred' : ''}${r ? (h ? ' ' : '') + two(r) : ''}`.trim();
    };
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const rest = n % 1000;
    const parts = [];
    if (crore) parts.push(`${two(crore)} Crore`);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    if (rest) parts.push(three(rest));
    return parts.join(' ');
  }

  function attachAmountInWords(container) {
    if (!container) return;
    const hero = container.querySelector('.res-hero-val, .res-main-value, .result-value, #res-total, #calc-display-result');
    if (!hero) return;
    const raw = (hero.textContent || '').replace(/[₹,\s]/g, '');
    const m = raw.match(/^-?\d+(?:\.\d+)?/);
    if (!m) return;
    const val = parseFloat(m[0]);
    const words = numberToIndianWords(val);
    let box = container.querySelector('.calc-words-box');
    if (!words) {
      if (box) box.style.display = 'none';
      return;
    }
    if (!box) {
      box = document.createElement('div');
      box.className = 'calc-words-box';
      hero.insertAdjacentElement('afterend', box);
    }
    box.style.display = 'block';
    box.textContent = `Rupees ${words} Only`;
  }

  function wrapToolIntoTwoPanel(toolId) {
    const content = document.getElementById('tool-view-content');
    if (!content) return;
    mountCalculatorModes(content, toolId);
    const card = content.querySelector('.tool-detail-card, .calc-card');
    if (!card || card.dataset.twoPanelApplied) return;

    const resultBox = card.querySelector('.output-card, .result-box, .res-box, .calc-result-card, [id$="-output"]');
    if (resultBox && !card.querySelector('.calc-two-panel')) {
      const grid = document.createElement('div');
      grid.className = 'calc-two-panel';
      const left = document.createElement('div');
      left.className = 'calc-panel-left';
      const right = document.createElement('div');
      right.className = 'calc-panel-right';

      const children = Array.from(card.children);
      let hitResult = false;
      children.forEach((ch) => {
        if (ch === resultBox || ch.contains(resultBox)) hitResult = true;
        if (hitResult) right.appendChild(ch);
        else left.appendChild(ch);
      });
      if (left.children.length > 0 && right.children.length > 0) {
        const rightHeader = document.createElement('div');
        rightHeader.className = 'calc-panel-right-header';
        rightHeader.textContent = getLang() === 'te' ? 'లెక్కింపు ఫలితం' : 'Calculated Result';
        right.prepend(rightHeader);
        grid.appendChild(left);
        grid.appendChild(right);
        card.appendChild(grid);
        card.dataset.twoPanelApplied = '1';
      }
    }

    // Add Breadcrumb + Reset & Print bar on individual calculator pages
    if (!content.querySelector('.tool-breadcrumb-bar')) {
      const catId = getToolCategory(toolId);
      const catObj = CATEGORIES.find((c) => c.id === catId);
      const catLabel = catObj ? (getLang() === 'te' ? catObj.te : catObj.en) : 'Calculators';
      const entry = getAllToolEntries().find((t) => t.id === toolId);
      const toolLabel = entry ? entry.title : toolId;
      const esc = global.escapeHtml || ((s) => s);
      const bc = document.createElement('div');
      bc.className = 'tool-breadcrumb-bar';
      bc.innerHTML = `
        <nav class="tool-breadcrumbs" aria-label="Breadcrumb">
          <button type="button" class="bc-link" id="bc-home-link">${getLang() === 'te' ? 'హోమ్' : 'Home'}</button>
          <span aria-hidden="true">›</span>
          <button type="button" class="bc-link" id="bc-cat-link">${esc(catLabel)}</button>
          <span aria-hidden="true">›</span>
          <span class="bc-current" aria-current="page">${esc(toolLabel)}</span>
        </nav>
        <div style="display:flex; gap:0.4rem;">
          ${content.querySelector('[data-tool-reset]') ? '' : `<button type="button" class="btn-text-action" id="btn-tool-reset">${getLang() === 'te' ? 'రీసెట్' : 'Reset'}</button>`}
          ${content.querySelector('[data-export-print]') ? '' : `<button type="button" class="btn-text-action" id="btn-tool-print">${getLang() === 'te' ? 'ప్రింట్' : 'Print'}</button>`}
        </div>
      `;
      content.prepend(bc);
      bc.querySelector('#bc-home-link')?.addEventListener('click', () => document.getElementById('brand-home-btn')?.click());
      bc.querySelector('#bc-cat-link')?.addEventListener('click', () => {
        document.getElementById('brand-home-btn')?.click();
        setTimeout(() => openCategoryView(catId), 20);
      });
      bc.querySelector('#btn-tool-reset')?.addEventListener('click', () => {
        if (typeof global.openTool === 'function') global.openTool(toolId);
      });
      bc.querySelector('#btn-tool-print')?.addEventListener('click', () => {
        if (global.AgroExports?.collectActiveToolReport(content)) global.print();
      });
    }

    // Add numeric inputmode for numeric inputs on mobile keyboards
    content.querySelectorAll('input[type="number"]').forEach((inp) => {
      if (!inp.getAttribute('inputmode')) inp.setAttribute('inputmode', 'decimal');
    });

    // Decode Shareable URL Parameters (?tool=vaddi&p=50000&r=2 or ?v-p=50000)
    try {
      const urlParams = new URLSearchParams(global.location?.search || '');
      const aliasMap = { p: 'v-p', r: 'v-r', m: 'v-m-direct' };
      urlParams.forEach((val, key) => {
        if (key === 'tool' || key === 'view') return;
        const targetId = aliasMap[key] || key;
        const el = document.getElementById(targetId);
        if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT')) {
          el.value = val;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    } catch {}

    // Live Auto-Calculation + "Save Record" button upgrade
    const calcBtn = content.querySelector('.calc-panel-left .btn-calc-large, .tool-detail-card .btn-calc-large');
    if (calcBtn && !calcBtn.dataset.liveWired) {
      calcBtn.dataset.liveWired = '1';
      const leftPanel = content.querySelector('.calc-panel-left') || content;
      leftPanel.querySelectorAll('input, select').forEach((inp) => {
        const triggerLive = () => {
          if (calcBtn.dataset.autoRunning) return;
          calcBtn.dataset.autoRunning = '1';
          try { calcBtn.click(); } catch {}
          delete calcBtn.dataset.autoRunning;
        };
        inp.addEventListener('input', triggerLive);
        inp.addEventListener('change', triggerLive);
      });
    }

    // PNG Receipt Slip Generator, Optional Receipt Metadata & Copy Share Link
    const rightPanel = content.querySelector('.calc-panel-right');
    if (rightPanel && !rightPanel.querySelector('.receipt-tools-bar')) {
      const entry = getAllToolEntries().find((t) => t.id === toolId);
      const toolTitle = entry ? entry.title : toolId;
      const isTeLang = getLang() === 'te';

      const printMeta = document.createElement('div');
      printMeta.className = 'print-receipt-meta';
      printMeta.style.display = 'none';
      rightPanel.prepend(printMeta);

      const result = rightPanel.querySelector('.output-card, .result-box, .res-box, .calc-result-card, [id$="-output"]');
      const hasResult = () => {
        if (!result || result.hidden || result.dataset.resultValid === 'false' || global.getComputedStyle(result).display === 'none') return false;
        const value = result.querySelector('.output-hero-val, .res-hero-val, .res-hero-main, .res-main-value, .result-value, .breakdown-val') || result;
        return /[0-9౦-౯]/.test(value.textContent || '');
      };
      const rcptBox = document.createElement('div');
      rcptBox.className = 'receipt-tools-bar';
      rcptBox.style.cssText = 'margin-top:10px; padding-top:10px; border-top:1px solid var(--card-border);';
      rcptBox.innerHTML = `
        <details class="surface-subtle" style="padding:8px 10px; margin-bottom:8px;">
          <summary style="cursor:pointer; font-size:0.8rem; font-weight:700;">${global.AgroIcons?.render('receipt') || ''} ${isTeLang ? 'రసీదు వివరాలు (ఐచ్ఛికం)' : 'Receipt Slip Details (Optional)'}</summary>
          <div class="form-grid-3" style="margin-top:8px; gap:6px;">
            <input type="text" id="rcpt-party" class="form-control" placeholder="${isTeLang ? 'రైతు / పేరు' : 'Farmer / Party Name'}" style="min-height:38px; font-size:0.82rem;">
            <input type="text" id="rcpt-village" class="form-control" placeholder="${isTeLang ? 'గ్రామం' : 'Village'}" style="min-height:38px; font-size:0.82rem;">
            <input type="text" id="rcpt-lot" class="form-control" placeholder="${isTeLang ? 'లాట్ / వాహనం నం.' : 'Lot / Vehicle No.'}" style="min-height:38px; font-size:0.82rem;">
          </div>
        </details>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-export-pill" id="btn-tool-receipt-png" style="flex:1;">${global.AgroIcons?.render('receipt') || ''} ${isTeLang ? 'రసీదు PNG' : 'Receipt PNG'}</button>
          <button type="button" class="btn-export-pill" id="btn-tool-copy-link" style="flex:1;">${global.AgroIcons?.render('share') || ''} ${isTeLang ? 'లింక్ కాపీ' : 'Copy Link'}</button>
        </div>
      `;
      rightPanel.appendChild(rcptBox);
      const syncResultActions = () => {
        const valid = hasResult();
        rcptBox.querySelectorAll('button').forEach(button => { button.disabled = !valid; });
      };
      if (result) new MutationObserver(syncResultActions).observe(result, { subtree: true, childList: true, characterData: true, attributes: true });
      syncResultActions();

      const syncPrintMeta = () => {
        const p = document.getElementById('rcpt-party')?.value?.trim() || '';
        const v = document.getElementById('rcpt-village')?.value?.trim() || '';
        const l = document.getElementById('rcpt-lot')?.value?.trim() || '';
        const parts = [];
        if (p) parts.push(`Party: ${p}`);
        if (v) parts.push(`Village: ${v}`);
        if (l) parts.push(`Lot/Vehicle: ${l}`);
        printMeta.textContent = parts.length ? `${toolTitle} • ${parts.join(' | ')}` : toolTitle;
      };
      rcptBox.querySelectorAll('input').forEach((i) => i.addEventListener('input', syncPrintMeta));
      syncPrintMeta();

      document.getElementById('btn-tool-copy-link')?.addEventListener('click', () => {
        if (!hasResult()) return;
        const slug = toolId.replace(/^tool-/, '');
        const qs = new URLSearchParams({ tool: slug });
        content.querySelectorAll('.calc-panel-left input[id], .calc-panel-left select[id]').forEach((el) => {
          if (el.id && el.value !== '' && !el.id.startsWith('rcpt-')) qs.set(el.id, el.value);
        });
        const shareUrl = `${global.location?.origin || 'https://agrocalcc.pages.dev'}/?${qs.toString()}`;
        global.navigator?.clipboard?.writeText(shareUrl).catch(() => {});
        global.AgroLegacy?.showToast?.(isTeLang ? '✓ షేర్ లింక్ కాపీ అయింది!' : '✓ Shareable link copied!');
      });

      document.getElementById('btn-tool-receipt-png')?.addEventListener('click', async () => {
        if (!hasResult()) return;
        try {
          const canvas = document.createElement('canvas');
          const rows = Array.from(rightPanel.querySelectorAll('.breakdown-table-row, .breakdown-item')).slice(0, 10);
          const party = document.getElementById('rcpt-party')?.value?.trim();
          const village = document.getElementById('rcpt-village')?.value?.trim();
          const lot = document.getElementById('rcpt-lot')?.value?.trim();
          const heroMain = rightPanel.querySelector('.res-hero-main, .output-hero-val')?.textContent?.trim() || 'Result';
          const heroSub = rightPanel.querySelector('.res-hero-sub, .output-hero-label')?.textContent?.trim() || '';

          const w = 780;
          const h = 290 + rows.length * 40 + ((party || village || lot) ? 44 : 0);
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#059669';
          ctx.fillRect(0, 0, w, 72);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 24px sans-serif';
          ctx.fillText('AgroCalc Official Receipt Slip', 28, 36);
          ctx.font = '14px sans-serif';
          ctx.fillText(`${toolTitle} • ${new Date().toLocaleString('en-IN')}`, 28, 58);

          let y = 104;
          if (party || village || lot) {
            ctx.fillStyle = '#334155';
            ctx.font = 'bold 15px sans-serif';
            const metaLine = [party && `Party: ${party}`, village && `Village: ${village}`, lot && `Lot/Veh: ${lot}`].filter(Boolean).join('   |   ');
            ctx.fillText(metaLine.slice(0, 82), 28, y);
            y += 38;
          }
          ctx.fillStyle = '#ECFDF5';
          ctx.fillRect(28, y - 22, w - 56, 76);
          ctx.fillStyle = '#065F46';
          ctx.font = 'bold 30px sans-serif';
          ctx.fillText(heroMain.slice(0, 44), 44, y + 14);
          ctx.font = '14px sans-serif';
          ctx.fillText(heroSub.slice(0, 78), 44, y + 40);
          y += 82;

          rows.forEach((r, idx) => {
            const lbl = r.querySelector('.breakdown-row-label, .breakdown-label')?.textContent?.trim() || '';
            const val = r.querySelector('.breakdown-row-val, .breakdown-val')?.textContent?.trim() || '';
            if (idx % 2 === 0) { ctx.fillStyle = '#F8FAFC'; ctx.fillRect(28, y - 20, w - 56, 36); }
            ctx.fillStyle = '#475569';
            ctx.font = '15px sans-serif';
            ctx.fillText(lbl.slice(0, 44), 40, y + 2);
            ctx.fillStyle = '#0F172A';
            ctx.font = 'bold 15px sans-serif';
            ctx.fillText(val.slice(0, 34), w - 300, y + 2);
            y += 40;
          });

          ctx.fillStyle = '#64748B';
          ctx.font = '12px sans-serif';
          ctx.fillText('Generated by AgroCalc (https://agrocalcc.pages.dev)', 28, h - 18);

          canvas.toBlob(async (blob) => {
            if (!blob) return;
            const file = new File([blob], `agrocalc_receipt_${toolId.replace('tool-', '')}.png`, { type: 'image/png' });
            if (global.navigator?.canShare?.({ files: [file] })) {
              try { await global.navigator.share({ files: [file], title: `${toolTitle} - AgroCalc` }); return; } catch {}
            }
            const u = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = u;
            a.download = file.name;
            a.click();
            setTimeout(() => URL.revokeObjectURL(u), 1000);
          }, 'image/png');
        } catch {}
      });
    }

    // Related tools strip (with explicit cross-links for overlapping converters)
    if (!content.querySelector('.related-tools-strip')) {
      const RELATED_OVERRIDES = {
        'tool-unit': ['tool-weight', 'tool-volume', 'tool-temp', 'tool-dharani'],
        'tool-weight': ['tool-unit', 'tool-volume', 'tool-temp', 'tool-kata'],
        'tool-volume': ['tool-unit', 'tool-weight', 'tool-temp', 'tool-irrigation'],
        'tool-temp': ['tool-unit', 'tool-weight', 'tool-volume', 'tool-weather'],
        'tool-fuel-economy': ['tool-fuel-cost', 'tool-speed', 'tool-tractor'],
        'tool-fuel-cost': ['tool-fuel-economy', 'tool-speed', 'tool-tractor']
      };
      const allEntries = getAllToolEntries();
      const byId = Object.fromEntries(allEntries.map((t) => [t.id, t]));
      const cat = getToolCategory(toolId);
      const related = RELATED_OVERRIDES[toolId]
        ? RELATED_OVERRIDES[toolId].map((id) => byId[id]).filter(Boolean)
        : allEntries.filter((t) => t.category === cat && t.id !== toolId).slice(0, 4);
      if (related.length > 0) {
        const strip = document.createElement('div');
        strip.className = 'related-tools-strip';
        strip.innerHTML = `
          <div style="font-size:0.82rem;font-weight:800;color:var(--text-muted);">${getLang() === 'te' ? 'ఇతర సంబంధిత లెక్కలు' : 'Related calculators'}</div>
          <div class="related-tools-row">
            ${related.map((r) => `<button type="button" class="cat-filter-chip" data-related-tool="${r.id}">${global.escapeHtml ? global.escapeHtml(r.title) : r.title}</button>`).join('')}
          </div>
        `;
        strip.querySelectorAll('[data-related-tool]').forEach((b) => {
          b.addEventListener('click', () => global.openTool && global.openTool(b.getAttribute('data-related-tool')));
        });
        content.appendChild(strip);
      }
    }

    // Rate-as-of label & indicative disclaimer on rate-based calculators
    const RATE_BASED_TOOLS = new Set(['tool-post-office', 'tool-po-rd', 'tool-ssy', 'tool-agri-loan', 'tool-ts-reg', 'tool-kusum-pump', 'tool-rythu-bharosa', 'tool-income-tax', 'tool-ppf-nps']);
    if (rightPanel && RATE_BASED_TOOLS.has(toolId) && !rightPanel.querySelector('.rate-as-of-note')) {
      const rateNote = document.createElement('div');
      rateNote.className = 'rate-as-of-note badge-warn';
      rateNote.style.cssText = 'margin-top:8px; font-size:0.76rem;';
      const asOf = global.AGRO_RATES_CONFIG?.asOf || 'Dec 2026';
      rateNote.textContent = getLang() === 'te'
        ? `రేటు తేదీ: ${asOf} • ఇది అంచనా మాత్రమే, దయచేసి మీ బ్యాంకు / కార్యాలయంలో నిర్ధారించుకోండి.`
        : `Rate as of ${asOf} • Indicative only, confirm with your bank/office.`;
      rightPanel.appendChild(rateNote);
    }

    // Wrap formula-explain-box into collapsed "Show steps" details
    content.querySelectorAll('.formula-explain-box').forEach((fb) => {
      if (fb.closest('details.calc-show-steps')) return;
      const det = document.createElement('details');
      det.className = 'calc-show-steps surface-subtle';
      det.style.cssText = 'padding:8px 10px; margin-top:8px;';
      const sum = document.createElement('summary');
      sum.style.cssText = 'cursor:pointer; font-size:0.82rem; font-weight:700;';
      sum.textContent = getLang() === 'te' ? 'లెక్కింపు దశలు చూడు (Show steps)' : 'Show steps';
      fb.parentNode?.insertBefore(det, fb);
      det.appendChild(sum);
      det.appendChild(fb);
    });

    attachAmountInWords(content);
    if (!content.dataset.wordsObserved && typeof MutationObserver !== 'undefined') {
      content.dataset.wordsObserved = '1';
      const obs = new MutationObserver(() => attachAmountInWords(content));
      obs.observe(content, { childList: true, subtree: true, characterData: true });
    }
  }

  function snapshotToolInputs() {
    const content = document.getElementById('tool-view-content');
    if (!content) return null;
    const snap = {};
    content.querySelectorAll('input[id], select[id], textarea[id]').forEach((el) => {
      snap[el.id] = (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value;
    });
    return snap;
  }

  function restoreToolInputs(snap) {
    if (!snap) return;
    const content = document.getElementById('tool-view-content');
    if (!content) return;
    Object.entries(snap).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = Boolean(val);
      else el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  function hookLanguageAndToolShell() {
    if (typeof global.applyLang === 'function' && !global.applyLang.__shellWrapped) {
      const origApplyLang = global.applyLang;
      const wrapped = function (lang) {
        const snap = snapshotToolInputs();
        const res = origApplyLang.apply(this, arguments);
        if (snap && Object.keys(snap).length > 0) restoreToolInputs(snap);
        renderQuickTiles();
        renderRecentTools();
        renderCategoryCards();
        if (document.querySelector('#view-dashboard.is-directory-mode')) renderCategoryToolsView();
        injectShellIcons();
        return res;
      };
      wrapped.__shellWrapped = true;
      global.applyLang = wrapped;
    }

    const langBtn = document.getElementById('lang-toggle-btn');
    if (langBtn && !langBtn.dataset.shellLangHooked) {
      langBtn.dataset.shellLangHooked = '1';
      langBtn.addEventListener('click', () => {
        const snap = snapshotToolInputs();
        if (snap && Object.keys(snap).length > 0) {
          setTimeout(() => {
            restoreToolInputs(snap);
            renderQuickTiles();
            renderCategoryCards();
            injectShellIcons();
          }, 0);
        }
      }, true);
    }

    if (typeof global.openTool === 'function' && !global.openTool.__shellWrapped) {
      const origOpenTool = global.openTool;
      const wrappedOpen = function (toolId) {
        const res = origOpenTool.apply(this, arguments);
        setActiveNav(toolId === 'tool-calc' ? 'calc' : 'all-tools');
        const platform = document.getElementById('view-platform');
        if (platform) { platform.classList.remove('view-active'); platform.classList.add('view-hidden'); }
        wrapToolIntoTwoPanel(toolId);
        recordRecentTool(toolId);
        return res;
      };
      wrappedOpen.__shellWrapped = true;
      global.openTool = wrappedOpen;
    }
  }

  function initKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (e.key === 'Escape') {
        if (closeSettings()) return;
        const onb = document.getElementById('onboarding-modal');
        if (onb && onb.style.display !== 'none') { onb.style.display = 'none'; return; }
        if (global.STATE?.currentTool) {
          document.getElementById('btn-back-home')?.click();
        }
      } else if (e.key === 'Enter' && tag === 'INPUT' && e.target.closest('#tool-view-content')) {
        const calcBtn = document.querySelector('#tool-view-content .btn-calc-large, #tool-view-content .btn-primary');
        if (calcBtn) calcBtn.click();
      }
    });
  }

  function syncHomeCompactMode() {
    const dash = document.getElementById('view-dashboard');
    if (!dash) return;
    dash.classList.add('home-compact-mode');

    const searchInput = document.getElementById('tool-search');
    if (searchInput && !searchInput.dataset.compactBound) {
      searchInput.dataset.compactBound = '1';
      searchInput.addEventListener('input', () => {
        const searching = searchInput.value.trim().length > 0;
        dash.classList.toggle('is-searching', searching);
        if (searching && dash.classList.contains('is-directory-mode')) {
          dash.classList.remove('is-directory-mode');
          document.getElementById('category-tools-view').style.display = 'none';
          document.querySelectorAll('#section-split-bar [data-split]').forEach((button) => button.setAttribute('aria-pressed', 'false'));
          setActiveNav('all-tools');
        }
      });
    }

    document.querySelectorAll('#region-nav .region-pill[data-region]').forEach((pill) => {
      if (pill.dataset.compactBound) return;
      pill.dataset.compactBound = '1';
      pill.addEventListener('click', () => {
        const reg = pill.getAttribute('data-region');
        if (reg === 'telangana' || reg === 'india' || reg === 'intl') {
          dash.classList.remove('home-compact-mode');
        } else if (reg === 'all') {
          dash.classList.add('home-compact-mode');
        }
      });
    });

    document.getElementById('brand-home-btn')?.addEventListener('click', () => {
      dash.classList.add('home-compact-mode');
      dash.classList.remove('is-searching', 'is-directory-mode');
      activeRegionFilter = 'all';
      activeCatFilter = 'all';
      activeModuleFilter = 'all';
      dirSearchQuery = '';
      document.querySelectorAll('#section-split-bar [data-split]').forEach((button) => button.setAttribute('aria-pressed', 'false'));
      dirPageLimit = 18;
      setActiveNav('home');
      const catView = document.getElementById('category-tools-view');
      if (catView) catView.style.display = 'none';
      if (typeof global.scrollTo === 'function') global.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function initCalcShell() {
    if (initCalcShell.__done) return;
    initCalcShell.__done = true;
    const search = document.getElementById('signature-search');
    const dashboard = document.getElementById('view-dashboard');
    const homeSearch = document.getElementById('signature-home-search');
    const headerSearch = document.getElementById('signature-header-search');
    if (search && dashboard && homeSearch && headerSearch) {
      const syncSearchDock = () => {
        if (!dashboard.isConnected) return;
        const dockInHeader = dashboard.classList.contains('view-hidden') || dashboard.classList.contains('is-directory-mode');
        const target = dockInHeader ? headerSearch : homeSearch;
        if (search.parentElement !== target) {
          const focused = search.contains(document.activeElement) ? document.activeElement : null;
          target.appendChild(search);
          focused?.focus({ preventScroll: true });
        }
      };
      new MutationObserver(syncSearchDock).observe(dashboard, { attributes: true, attributeFilter: ['class'] });
      syncSearchDock();
    }
    injectShellIcons();
    renderQuickTiles();
    renderRecentTools();
    renderCategoryCards();
    initSettingsSheet();
    initSidebarNav();
    initRecentSearches();
    hookLanguageAndToolShell();
    initKeyboardShortcuts();
    syncHomeCompactMode();
    const openToolId = global.STATE?.currentTool;
    if (openToolId) setActiveNav(openToolId === 'tool-calc' ? 'calc' : 'all-tools');
    else if (dashboard?.classList.contains('view-active')) setActiveNav('home');
    else if (document.querySelector('#view-farmers-news.view-active')) setActiveNav('news');
    else if (document.querySelector('#view-platform.view-active')) {
      const view = /^#\/?admin$/i.test(global.location.hash) ? 'admin' : new URLSearchParams(global.location.search).get('view');
      if (view) setActiveNav(view);
    }

    document.getElementById('btn-hero-explore')?.addEventListener('click', () => openCategoryView('all'));
    document.getElementById('btn-top-dashboard')?.addEventListener('click', () => {
      global.openPlatformSection && global.openPlatformSection('farm-manager');
    });
    document.querySelectorAll('[data-top-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-top-nav');
        document.querySelectorAll('[data-top-nav]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (key === 'all') {
          openCategoryView('all');
        } else if (key === 'news') {
          document.getElementById('pill-news')?.click();
        } else {
          const regionPill = document.querySelector(`#region-nav .region-pill[data-region="${key}"]`);
          if (regionPill) regionPill.click();
        }
      });
    });

    document.getElementById('btn-tool-font-toggle')?.addEventListener('click', () => {
      const cur = parseFloat(document.documentElement.style.getPropertyValue('--font-scale') || '1') || 1;
      const next = cur >= 1.12 ? 1 : 1.16;
      applyFontScale(next);
      const b = document.getElementById('btn-tool-font-toggle');
      if (b) b.textContent = next > 1 ? 'A-' : 'A+';
    });

    document.getElementById('btn-tool-speak')?.addEventListener('click', () => {
      try {
        if (!global.speechSynthesis) return;
        const hero = document.querySelector('#view-tool-detail .res-hero-box')?.textContent?.trim();
        const fallback = document.querySelector('#view-tool-detail .result-box, #view-tool-detail .calc-panel-right')?.textContent?.trim();
        const text = (hero || fallback || '').replace(/\s+/g, ' ').slice(0, 260);
        if (!text) return;
        global.speechSynthesis.cancel();
        const utt = new global.SpeechSynthesisUtterance(text);
        utt.lang = getLang() === 'te' ? 'te-IN' : 'en-IN';
        global.speechSynthesis.speak(utt);
      } catch {}
    });

    document.getElementById('btn-onboarding-skip')?.addEventListener('click', () => {
      localStorage.setItem(STORAGE_KEYS.onboarded, '1');
      const m = document.getElementById('onboarding-modal');
      if (m) m.style.display = 'none';
    });

    const syncNetlifyHudOffset = () => {
      try {
        const hasHud = Boolean(
          document.querySelector('script[src*="/.netlify/scripts/hud"]') ||
          document.querySelector('[data-nf-variant="public"]')
        );
        document.body?.classList.toggle('has-netlify-hud', hasHud);
      } catch {}
    };
    syncNetlifyHudOffset();
    setTimeout(syncNetlifyHudOffset, 600);
    if (global.STATE?.currentTool) {
      wrapToolIntoTwoPanel(global.STATE.currentTool);
    }
    setTimeout(() => {
      if (global.STATE?.currentTool) wrapToolIntoTwoPanel(global.STATE.currentTool);
    }, 60);

    // Dynamic unified tool count across UI
    const totalTools = getAllToolEntries().length;
    const countChip = document.getElementById('hero-count-chip');
    if (countChip && totalTools > 0) countChip.textContent = `${totalTools} Calculators`;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CATEGORIES, getToolCategory };
    return;
  }

  global.AgroShell = {
    setActiveNav,
    init: initCalcShell,
    CATEGORIES,
    getToolCategory,
    openCategoryView,
    renderCategoryToolsView,
    wrapToolIntoTwoPanel,
    recordRecentTool,
    renderQuickTiles,
    renderCategoryCards,
    applyThemeMode,
    applyFontScale,
    toggleSettings,
    numberToIndianWords,
    showOnboarding
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', hookLanguageAndToolShell);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initCalcShell);
    } else {
      initCalcShell();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
