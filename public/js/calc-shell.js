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

  const ROLE_QUICK_TILES = {
    farmer: ['tool-vaddi', 'tool-dharani', 'tool-gold', 'tool-paddy', 'tool-fertilizer', 'tool-loan', 'tool-kata', 'tool-gst'],
    shop: ['tool-gst', 'tool-margin', 'tool-discount', 'tool-vaddi', 'tool-gold', 'tool-calc', 'tool-loan', 'tool-words'],
    student: ['tool-calc', 'tool-percent', 'tool-stats', 'tool-geometry', 'tool-currency', 'tool-unit', 'tool-speed', 'tool-temp']
  };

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
      const mainTitle = lang === 'te' ? bi.teTitle : bi.enTitle;
      const subHtml = lang === 'te' ? `<span class="popular-en-sub">${esc(bi.enTitle)}</span>` : '';
      return `
        <button type="button" class="quick-tile-card popular-scroll-card" data-open-tool="${t.id}">
          <span class="quick-tile-icon">${iconSvg}</span>
          <span class="popular-te-title ${lang === 'te' ? 'te-main' : ''}">${esc(mainTitle)}</span>
          ${subHtml}
          <span class="popular-desc">${esc(bi.desc)}</span>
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
      sec.style.display = 'none';
      sec.innerHTML = '';
      return;
    }
    const tools = getAllToolEntries();
    const byId = Object.fromEntries(tools.map((t) => [t.id, t]));
    const items = ids.slice(0, 3).map((id) => byId[id]).filter(Boolean);
    if (items.length === 0) {
      const lang = getLang();
      sec.style.display = 'block';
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
    sec.style.display = 'block';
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
    document.querySelectorAll('.app-sidebar [data-side-nav], .app-sidebar .sidebar-link').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.bottom-nav .nav-item').forEach((b) => b.classList.remove('active'));
    if (tabKey === 'home') {
      document.querySelector('.app-sidebar [data-side-nav="home"]')?.classList.add('active');
      document.querySelector('.bottom-nav .nav-item[data-nav="home"]')?.classList.add('active');
    } else if (tabKey === 'all-tools' || tabKey === 'tools') {
      document.querySelector('.app-sidebar [data-side-nav="all-tools"]')?.classList.add('active');
      document.querySelector('.bottom-nav .nav-item[data-nav="tools"]')?.classList.add('active');
    } else if (tabKey === 'weather' || tabKey === 'mandi' || tabKey === 'live-agri') {
      document.querySelector(`.app-sidebar [data-side-nav="${tabKey === 'mandi' ? 'mandi' : 'weather'}"]`)?.classList.add('active');
    } else if (tabKey === 'farm-manager') {
      document.querySelector('.bottom-nav .nav-item[data-nav="farm-manager"]')?.classList.add('active');
    }
  }

  let activeRegionFilter = 'all';
  let activeCatFilter = 'all';
  let activeSortAz = false;
  let dirSearchQuery = '';
  let dirPageLimit = 18;

  function openCategoryView(catId) {
    activeCatFilter = catId || 'all';
    dirPageLimit = 18;
    global.AgroPlatform?.clearActiveSection?.();
    if (global.STATE) global.STATE.currentTool = null;
    ['view-tool-detail', 'view-farmers-news', 'view-platform'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) { el.classList.remove('view-active'); el.classList.add('view-hidden'); }
    });
    const dash = document.getElementById('view-dashboard');
    if (dash) {
      dash.classList.remove('view-hidden');
      dash.classList.add('view-active', 'is-directory-mode');
      dash.classList.remove('is-searching');
    }
    setActiveNav('all-tools');
    const view = document.getElementById('category-tools-view');
    if (!view) return;
    renderCategoryToolsView();
    view.style.display = 'block';
    if (typeof global.scrollTo === 'function') global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCategoryToolsView() {
    const view = document.getElementById('category-tools-view');
    if (!view) return;
    const lang = getLang();
    const tools = getAllToolEntries();
    let favIds = [];
    let recentIds = [];
    try {
      favIds = typeof global.getFavorites === 'function'
        ? global.getFavorites()
        : JSON.parse(localStorage.getItem('omni_favorites') || localStorage.getItem('omni_favs') || '[]');
    } catch {}
    try { recentIds = JSON.parse(localStorage.getItem(STORAGE_KEYS.recentTools) || '[]'); } catch {}

    let filtered = tools.slice();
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
      filtered = filtered.filter((t) => `${t.title} ${t.desc} ${t.id}`.toLowerCase().includes(q));
    }

    if (activeSortAz) filtered.sort((a, b) => a.title.localeCompare(b.title));

    const regionTabsHtml = [
      { id: 'all', label: lang === 'te' ? 'అన్నీ (All)' : 'All Tools' },
      { id: 'telangana', label: lang === 'te' ? 'తెలంగాణ & రైతు' : 'Telangana & Farm' },
      { id: 'india', label: lang === 'te' ? 'భారతదేశం' : 'All-India' },
      { id: 'intl', label: lang === 'te' ? 'యూనివర్సల్' : 'Universal' }
    ].map((r) => `<button type="button" class="dir-region-tab ${activeRegionFilter === r.id ? 'active' : ''}" data-region-tab="${r.id}">${r.label}</button>`).join('');

    const chipsHtml = [
      { id: 'all', label: lang === 'te' ? 'అన్ని విభాగాలు' : 'All Categories' },
      { id: 'favorites', label: lang === 'te' ? 'ఇష్టమైనవి' : 'Favourites' },
      { id: 'recent', label: lang === 'te' ? 'ఇటీవలి' : 'Recently Used' },
      ...CATEGORIES.map((c) => ({ id: c.id, label: lang === 'te' ? c.te : c.en }))
    ].map((c) => `<button type="button" class="cat-filter-chip ${activeCatFilter === c.id ? 'active' : ''}" data-cat-chip="${c.id}">${c.label}</button>`).join('');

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
        <div class="cat-view-top" style="flex-wrap:wrap; gap:0.65rem;">
          <button type="button" class="btn-text-action dir-home-back" id="btn-close-cat-view">← ${lang === 'te' ? 'హోమ్' : 'Home'}</button>
          <div class="dir-region-tabs" role="tablist" aria-label="Region scope">${regionTabsHtml}</div>
          <div style="display:flex;gap:0.5rem;align-items:center;margin-left:auto;flex-wrap:wrap;">
            <input type="text" id="dir-search-input" class="form-control" style="max-width:240px; min-height:40px !important; padding:0.35rem 0.75rem;" value="${global.escapeHtml ? global.escapeHtml(dirSearchQuery) : dirSearchQuery}" placeholder="${lang === 'te' ? 'డైరెక్టరీలో వెతకండి...' : 'Filter directory...'}">
            <span style="font-size:0.84rem;font-weight:700;color:var(--text-muted);">${filtered.length} ${lang === 'te' ? 'టూల్స్' : 'calculators'}</span>
            <button type="button" class="btn-text-action" id="btn-toggle-az">${activeSortAz ? 'A–Z ✓' : 'Sort A–Z'}</button>
          </div>
        </div>
        <div class="cat-filter-chips">${chipsHtml}</div>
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
      });
    });
    document.getElementById('dir-search-input')?.addEventListener('input', (e) => {
      dirSearchQuery = e.target.value || '';
      dirPageLimit = 18;
      renderCategoryToolsView();
      const inp = document.getElementById('dir-search-input');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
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
      dirPageLimit += 18;
      renderCategoryToolsView();
    });
    document.getElementById('btn-toggle-az')?.addEventListener('click', () => {
      activeSortAz = !activeSortAz;
      renderCategoryToolsView();
    });
    view.querySelectorAll('[data-cat-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        activeCatFilter = chip.getAttribute('data-cat-chip');
        dirPageLimit = 18;
        renderCategoryToolsView();
      });
    });
    view.querySelectorAll('[data-fav-toggle]').forEach((star) => {
      star.addEventListener('click', (e) => {
        e.stopPropagation();
        const tid = star.getAttribute('data-fav-toggle');
        if (tid && typeof global.toggleFavorite === 'function') {
          global.toggleFavorite(tid);
          renderCategoryToolsView();
        }
      });
    });
    view.querySelectorAll('.tool-card[data-tool]').forEach((card) => {
      card.addEventListener('click', () => global.openTool && global.openTool(card.getAttribute('data-tool')));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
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
      btn.classList.toggle('active', btn.getAttribute('data-theme-choice') === valid);
    });
  }

  function applyFontScale(scale) {
    const clamped = Math.max(0.88, Math.min(1.24, Math.round(scale * 100) / 100));
    localStorage.setItem(STORAGE_KEYS.fontScale, String(clamped));
    document.documentElement.style.setProperty('--font-scale', String(clamped));
    const lbl = document.getElementById('lbl-font-scale');
    if (lbl) lbl.textContent = `${Math.round(clamped * 100)}%`;
  }

  function initSettingsSheet() {
    const sheet = document.getElementById('settings-sheet');
    const openBtns = [document.getElementById('btn-settings-open'), document.getElementById('sidebar-settings-btn')];
    const closeBtn = document.getElementById('btn-settings-close');

    const setSheetOpen = (open) => {
      if (!sheet) return;
      sheet.style.display = open ? 'flex' : 'none';
      if (typeof document !== 'undefined' && document.body) {
        document.body.style.overflow = open ? 'hidden' : '';
      }
      if (open) {
        const hd = document.getElementById('history-drawer');
        const bd = document.getElementById('drawer-backdrop');
        if (hd) { hd.classList.remove('open'); hd.setAttribute('aria-hidden', 'true'); }
        if (bd) bd.classList.remove('open');
      }
    };
    openBtns.forEach((b) => b?.addEventListener('click', () => {
      if (sheet) setSheetOpen(sheet.style.display === 'none' || !sheet.style.display);
    }));
    closeBtn?.addEventListener('click', () => setSheetOpen(false));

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
      setSheetOpen(false);
      openQuickTilesPicker();
    });
    document.getElementById('btn-replay-onboarding')?.addEventListener('click', () => {
      setSheetOpen(false);
      showOnboarding(1);
    });
    sheet?.querySelectorAll('[data-platform], [data-open-news], #history-toggle-btn, #palette-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        setSheetOpen(false);
      });
    });
    document.getElementById('btn-quick-tiles-close')?.addEventListener('click', () => {
      const m = document.getElementById('quick-tiles-modal');
      if (m) m.style.display = 'none';
    });

    // Full JSON Backup & Restore in Settings
    const sheetBody = sheet?.querySelector('.settings-sheet-body') || sheet?.querySelector('.settings-sheet') || sheet;
    if (sheetBody && !document.getElementById('btn-json-backup')) {
      const backupWrap = document.createElement('div');
      backupWrap.style.cssText = 'display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; padding-top:10px; border-top:1px solid var(--card-border);';
      backupWrap.innerHTML = `
        <button type="button" class="settings-chip" id="btn-json-backup" style="flex:1; padding:8px 10px;">💾 Export JSON Backup</button>
        <label class="settings-chip" style="flex:1; padding:8px 10px; text-align:center; cursor:pointer;">📂 Restore JSON<input type="file" id="inp-json-restore" accept="application/json,.json" style="display:none;"></label>
      `;
      sheetBody.appendChild(backupWrap);

      document.getElementById('btn-json-backup')?.addEventListener('click', () => {
        const keys = [
          'omni_history', 'omni_favorites', 'omni_favs',
          'agrocalc_farm_manager_v1', 'agro_farm_records_v1',
          'agrocalc_saved_comparisons_v1', 'agrocalc_price_compares_v1',
          'agrocalc_quick_tiles_v1', 'agro_quick_tiles_v1',
          'omni_lang', 'omni_theme', 'omni_color_theme'
        ];
        const dump = { exportedAt: new Date().toISOString(), app: 'AgroCalc', data: {} };
        keys.forEach((k) => {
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
          const text = await file.text();
          const parsed = JSON.parse(text);
          const payload = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
          Object.entries(payload).forEach(([k, v]) => {
            if (typeof v === 'string') localStorage.setItem(k, v);
          });
          global.AgroLegacy?.showToast?.('✓ Backup restored! Reloading...');
          setTimeout(() => global.location?.reload(), 600);
        } catch {
          global.AgroLegacy?.showToast?.('⚠️ Invalid JSON backup file.');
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

    // Ask AgroCalc bilingual EN / Telugu / Tanglish intent + unit + Indian number parser
    const extractIndianNumbers = (raw) => {
      const normalized = String(raw || '')
        .replace(/,/g, '')
        .replace(/(\d+(?:\.\d+)?)\s*(?:crores?|cr|కోటి|కోట్లు)/gi, (_, n) => String(parseFloat(n) * 10000000))
        .replace(/(\d+(?:\.\d+)?)\s*(?:lakhs?|lacs?|లక్షలు|లక్ష|l)\b/gi, (_, n) => String(parseFloat(n) * 100000))
        .replace(/(\d+(?:\.\d+)?)\s*(?:k|వేలు|వేయి)\b/gi, (_, n) => String(parseFloat(n) * 1000));
      return {
        normalized,
        nums: (normalized.match(/\d+(?:\.\d+)?/g) || []).map(Number)
      };
    };

    const showAskReply = (title, value, meta) => {
      const box = document.getElementById('ask-assistant-reply');
      if (!box) return;
      const esc = global.escapeHtml || ((s) => String(s ?? ''));
      box.innerHTML = `<div class="ask-reply-title">${esc(title)}</div><div class="ask-reply-val">${esc(value)}</div><div class="ask-reply-meta">${esc(meta)}</div>`;
      box.classList.add('visible');
    };

    const parseAndPrefillAsk = (rawText) => {
      const q = String(rawText || '').trim();
      if (!q) return null;
      const { normalized, nums } = extractIndianNumbers(q);
      const lower = normalized.toLowerCase();
      const fmtInr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

      // 1. Village Vaddi (handles typos: vadi/vadde, Telugu వడ్డీ, months/days)
      if (/vad+i|vad+e|interest|వడ్డీ/.test(lower)) {
        const principal = nums[0] || 0;
        const rate = nums.find((n, idx) => idx > 0 && n <= 15) || 2;
        const monthsMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:months?|mos?|m|నెలలు|నెల|nelalu|nela)/i);
        const daysMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:days?|d|రోజులు|rojulu)/i);
        const months = monthsMatch ? parseFloat(monthsMatch[1]) : (nums.find((n, idx) => idx >= 2 && n !== rate) || 0);
        const days = daysMatch ? parseFloat(daysMatch[1]) : 0;

        global.openTool?.('tool-vaddi');
        setTimeout(() => {
          const pEl = document.getElementById('v-p');
          const rEl = document.getElementById('v-r');
          const mEl = document.getElementById('v-mode');
          const mdEl = document.getElementById('v-m-direct');
          const ddEl = document.getElementById('v-d-direct');
          if (pEl && principal > 0) pEl.value = String(principal);
          if (rEl && rate > 0) rEl.value = String(rate);
          if (mEl) {
            mEl.value = 'direct';
            mEl.dispatchEvent(new Event('change', { bubbles: true }));
          }
          if (mdEl && months > 0) mdEl.value = String(months);
          if (ddEl && days >= 0) ddEl.value = String(days);
          pEl?.dispatchEvent(new Event('input', { bubbles: true }));
        }, 40);

        if (principal > 0 && (months > 0 || days > 0) && global.AGRO_CALCULATOR_REGISTRY?.computeVaddi) {
          const res = global.AGRO_CALCULATOR_REGISTRY.computeVaddi(principal, rate, months, days);
          showAskReply(
            'Village Vaddi Calculator',
            `${fmtInr(res.total)} Payable (Interest ${fmtInr(res.interest)})`,
            `Inputs: ${fmtInr(principal)} @ ₹${rate}/mo for ${months}m ${days}d (${res.apr.toFixed(1)}% APR). Assumption: simple monthly vaddi, 30 days/month.`
          );
          return { toolId: 'tool-vaddi', result: res };
        }
        showAskReply(
          'Opened Village Vaddi Calculator',
          'Missing duration or principal',
          'Tip: Try "50000 ki 2 rupees vaddi 8 months" to compute automatically.'
        );
        return { toolId: 'tool-vaddi', needsInput: true };
      }

      // 2. Loan EMI (handles lakh notation, percent, years/months)
      if (/emi|lo+an|mortgage|రుణ/.test(lower)) {
        const principal = nums[0] || 0;
        const pctMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:%|percent|pct|శాతం)/i);
        const yrMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?|y|సంవత్సరాలు|సంవత్సరం|samvatsara)/i);
        const rate = pctMatch ? parseFloat(pctMatch[1]) : (nums.find((n, idx) => idx > 0 && n <= 40) || 10.5);
        const years = yrMatch ? parseFloat(yrMatch[1]) : (nums.find((n, idx) => idx > 1 && n !== rate && n <= 40) || 3);

        global.openTool?.('tool-loan');
        setTimeout(() => {
          const aEl = document.getElementById('ln-a');
          const rEl = document.getElementById('ln-r');
          const yEl = document.getElementById('ln-y');
          const exEl = document.getElementById('ln-extra');
          if (aEl && principal > 0) aEl.value = String(principal);
          if (rEl && rate > 0) rEl.value = String(rate);
          if (yEl && years > 0) yEl.value = String(years);
          if (exEl) exEl.value = '0';
          document.getElementById('btn-run-ln')?.click();
        }, 40);

        if (principal > 0 && global.AGRO_CALCULATOR_REGISTRY?.computeLoanEmi) {
          const res = global.AGRO_CALCULATOR_REGISTRY.computeLoanEmi(principal, rate, years);
          showAskReply(
            'Loan EMI & Amortization',
            `${fmtInr(res.emi)} / month`,
            `Inputs: ${fmtInr(principal)} @ ${rate}% p.a. for ${years} yrs (${res.months} EMIs). Total Interest: ${fmtInr(res.totalInterest)}. Assumption: reducing balance.`
          );
          return { toolId: 'tool-loan', result: res };
        }
        return { toolId: 'tool-loan', needsInput: true };
      }

      // 3. Paddy Bags & Weight (handles "25 bags 40 kg paddy total" / తెలుగు వరి)
      if (/padd*y|vari|dhaanyam|rice|వరి|ధాన్యం/.test(lower)) {
        const bagsMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:bags?|basta|బస్తాలు)/i);
        const kgMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|కిలోలు)/i);
        const bags = bagsMatch ? parseFloat(bagsMatch[1]) : (nums[0] || 25);
        const bagKg = kgMatch ? parseFloat(kgMatch[1]) : (nums[1] || 40);

        global.openTool?.('tool-paddy');
        setTimeout(() => {
          const bEl = document.getElementById('pd-bags');
          const wEl = document.getElementById('pd-weight');
          if (bEl && bags > 0) bEl.value = String(bags);
          if (wEl && bagKg > 0) wEl.value = String(bagKg);
          document.getElementById('btn-run-paddy')?.click();
        }, 40);

        if (global.AGRO_CALCULATOR_REGISTRY?.computePaddy) {
          const res = global.AGRO_CALCULATOR_REGISTRY.computePaddy(bags, bagKg, 2320);
          showAskReply(
            'Telangana Paddy & Rice Mill Yield',
            `${res.grossKg.toLocaleString('en-IN')} kg (${res.quintals.toFixed(2)} Quintals)`,
            `At ₹2,320/Qtl MSP Grade-A = ${fmtInr(res.grossRevenue)} gross; ~${res.milledRiceQtl.toFixed(2)} Qtl rice (67% yield). Adjust tare/moisture in calculator.`
          );
          return { toolId: 'tool-paddy', result: res };
        }
        return { toolId: 'tool-paddy' };
      }

      // 4. Bhu Bharati / Dharani Land Conversion ("1 acre lo enni guntalu", guntas, gajalu)
      if (/gh?unt+a|gaja|acre|cent|dhar+ani|bhu\s*bharati|land|గుంట|గజ|ఎకర/.test(lower)) {
        const val = nums[0] || 1;
        const unit = /acre|ఎకర/.test(lower) ? 'acre' : (/gaja|గజ/.test(lower) ? 'gajam' : (/cent|సెంట్/.test(lower) ? 'cent' : 'gunta'));
        global.openTool?.('tool-dharani');
        setTimeout(() => {
          const vEl = document.getElementById('dh-val');
          const uEl = document.getElementById('dh-unit');
          if (vEl) vEl.value = String(val);
          if (uEl) uEl.value = unit;
          document.getElementById('btn-run-dh')?.click();
        }, 40);

        if (global.AGRO_CALCULATOR_REGISTRY?.computeDharani) {
          const res = global.AGRO_CALCULATOR_REGISTRY.computeDharani(val, unit);
          showAskReply(
            'Bhu Bharati / Dharani Land Converter',
            `${res.guntas.toFixed(2)} Guntas = ${Math.round(res.sqYd).toLocaleString('en-IN')} Gajalu`,
            `Converted ${val} ${unit} = ${res.acres.toFixed(4)} Acres = ${res.cents.toFixed(2)} Cents = ${Math.round(res.sqft).toLocaleString('en-IN')} Sq. Ft.`
          );
          return { toolId: 'tool-dharani', result: res };
        }
        return { toolId: 'tool-dharani' };
      }

      // 5. Additional domain routes (PMFBY, Fertilizer, Gold, CGPA, EV, GST, Weather, Mandi)
      if (/pmfby|insur|fasal|బీమా/.test(lower)) { global.openTool?.('tool-pmfby-insurance'); return { toolId: 'tool-pmfby-insurance' }; }
      if (/cgpa|sgpa|marks|percent.*marks/.test(lower)) { global.openTool?.('tool-cgpa-marks'); return { toolId: 'tool-cgpa-marks' }; }
      if (/ev\b|electric.*petrol|charging/.test(lower)) { global.openTool?.('tool-ev-vs-petrol'); return { toolId: 'tool-ev-vs-petrol' }; }
      if (/gold|silver|jewel|బంగార/.test(lower)) { global.openTool?.('tool-gold'); return { toolId: 'tool-gold' }; }
      if (/f[ei]rt|urea|dap|potash|ఎరువ/.test(lower)) { global.openTool?.('tool-fertilizer'); return { toolId: 'tool-fertilizer' }; }
      if (/gst|tax/.test(lower)) { global.openTool?.('tool-gst'); return { toolId: 'tool-gst' }; }
      if (/cheap|compare|value|పోలిక|చవక/.test(lower)) { global.openTool?.('tool-price-compare'); return { toolId: 'tool-price-compare' }; }
      if (/weather|rain|వాతావరణ/.test(lower)) { global.openPlatformSection?.('weather'); return { view: 'weather' }; }
      if (/mandi|cotton|mirchi|మండి/.test(lower)) { global.openPlatformSection?.('mandi'); return { view: 'mandi' }; }

      const searchInp = document.getElementById('tool-search');
      if (searchInp) {
        searchInp.value = q;
        searchInp.dispatchEvent(new Event('input', { bubbles: true }));
        searchInp.focus();
      }
      showAskReply(
        'Searched All Calculators',
        `Filtered tools for "${q}"`,
        'No voice required: type any EN/Telugu/Tanglish query with amount, acres, bags, or % rate.'
      );
      return { search: q };
    };

    global.__agroParseAsk = parseAndPrefillAsk;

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
      const toolCnt = getAllToolEntries().length || 107;
      body.innerHTML = `${dots}
        <h4>3. Works Offline Everywhere</h4>
        <p style="color:var(--text-secondary);font-size:0.92rem;line-height:1.5;">All ${toolCnt} calculators and My Farm records work without internet. Live weather, mandi, and IBJA bullion rates sync when online.</p>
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
          <span>›</span>
          <button type="button" class="bc-link" id="bc-cat-link">${esc(catLabel)}</button>
          <span>›</span>
          <span class="bc-current">${esc(toolLabel)}</span>
        </nav>
        <div style="display:flex; gap:0.4rem;">
          <button type="button" class="btn-text-action" id="btn-tool-reset">${getLang() === 'te' ? 'రీసెట్' : 'Reset'}</button>
          <button type="button" class="btn-text-action" id="btn-tool-print">${getLang() === 'te' ? 'ప్రింట్' : 'Print'}</button>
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
        if (typeof global.print === 'function') global.print();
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
      if (/calculate|లెక్కించు/i.test(calcBtn.textContent || '')) {
        calcBtn.innerHTML = `<span>💾</span> ${getLang() === 'te' ? 'రికార్డ్ సేవ్ చేయి' : 'Save Record'}`;
      }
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

      const rcptBox = document.createElement('div');
      rcptBox.className = 'receipt-tools-bar';
      rcptBox.style.cssText = 'margin-top:10px; padding-top:10px; border-top:1px solid var(--card-border);';
      rcptBox.innerHTML = `
        <details class="surface-subtle" style="padding:8px 10px; margin-bottom:8px;">
          <summary style="cursor:pointer; font-size:0.8rem; font-weight:700;">🧾 ${isTeLang ? 'రసీదు వివరాలు (ఐచ్ఛికం)' : 'Receipt Slip Details (Optional)'}</summary>
          <div class="form-grid-3" style="margin-top:8px; gap:6px;">
            <input type="text" id="rcpt-party" class="form-control" placeholder="${isTeLang ? 'రైతు / పేరు' : 'Farmer / Party Name'}" style="min-height:38px; font-size:0.82rem;">
            <input type="text" id="rcpt-village" class="form-control" placeholder="${isTeLang ? 'గ్రామం' : 'Village'}" style="min-height:38px; font-size:0.82rem;">
            <input type="text" id="rcpt-lot" class="form-control" placeholder="${isTeLang ? 'లాట్ / వాహనం నం.' : 'Lot / Vehicle No.'}" style="min-height:38px; font-size:0.82rem;">
          </div>
        </details>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn-export-pill" id="btn-tool-receipt-png" style="flex:1;">🖼️ ${isTeLang ? 'రసీదు PNG' : 'Receipt PNG'}</button>
          <button type="button" class="btn-export-pill" id="btn-tool-copy-link" style="flex:1;">🔗 ${isTeLang ? 'లింక్ కాపీ' : 'Copy Link'}</button>
        </div>
      `;
      rightPanel.appendChild(rcptBox);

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
          <div style="font-size:0.82rem;font-weight:800;color:var(--text-muted);text-transform:uppercase;">Related Calculators</div>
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

    // Wrap formula-explain-box into collapsed "Show steps" details (avoid double-nesting <details>)
    content.querySelectorAll('.formula-explain-box').forEach((fb) => {
      if (fb.closest('details.calc-show-steps')) return;
      if (fb.tagName === 'DETAILS') {
        fb.classList.add('calc-show-steps', 'surface-subtle');
        fb.style.cssText = 'padding:8px 10px; margin-top:8px;';
        return;
      }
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
        global.AgroPlatform?.clearActiveSection?.();
        const acBox = document.getElementById('search-autocomplete');
        if (acBox) acBox.style.display = 'none';
        const res = origOpenTool.apply(this, arguments);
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
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        document.getElementById('tool-search')?.focus();
      } else if (e.key === 'Escape') {
        const settings = document.getElementById('settings-sheet');
        if (settings && settings.style.display !== 'none') {
          settings.style.display = 'none';
          if (document.body) document.body.style.overflow = '';
          return;
        }
        const onb = document.getElementById('onboarding-modal');
        if (onb && onb.style.display !== 'none') { onb.style.display = 'none'; return; }
        if (global.STATE?.currentTool) {
          document.getElementById('btn-back-dashboard')?.click();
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
        dash.classList.toggle('is-searching', searchInput.value.trim().length > 0);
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
      global.AgroPlatform?.clearActiveSection?.();
      dash.classList.add('home-compact-mode');
      dash.classList.remove('is-searching', 'is-directory-mode');
      activeRegionFilter = 'all';
      activeCatFilter = 'all';
      dirPageLimit = 18;
      setActiveNav('home');
      const acBox = document.getElementById('search-autocomplete');
      if (acBox) acBox.style.display = 'none';
      const catView = document.getElementById('category-tools-view');
      if (catView) catView.style.display = 'none';
      if (typeof global.scrollTo === 'function') global.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function initCalcShell() {
    if (initCalcShell.__done) return;
    initCalcShell.__done = true;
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

    document.querySelectorAll('.bottom-nav .nav-item[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-nav');
        document.querySelectorAll('.bottom-nav .nav-item').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (target === 'home') {
          document.getElementById('brand-home-btn')?.click();
        } else if (target === 'tools') {
          document.getElementById('brand-home-btn')?.click();
          openCategoryView('all');
        } else if (target === 'weather' || target === 'mandi' || target === 'live-agri') {
          global.openPlatformSection && global.openPlatformSection(target);
        } else if (target === 'farm-manager') {
          global.openPlatformSection && global.openPlatformSection('farm-manager');
        } else if (target === 'saved') {
          document.getElementById('history-toggle-btn')?.click();
        } else if (target === 'more') {
          document.getElementById('btn-settings-open')?.click();
        }
      });
    });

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

  global.AgroShell = {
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
    numberToIndianWords,
    showOnboarding,
    parseAskQuery: (...args) => global.__agroParseAsk?.(...args)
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
