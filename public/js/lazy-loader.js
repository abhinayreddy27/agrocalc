/**
 * AgroCalc 4.0 — Lazy Module & Code-Splitting Loader
 * Loads heavy calculator, news, export, telemetry, and farm modules on demand.
 */
(function (global) {
  'use strict';

  const CHUNK_MAP = {
    toolsA: '/dist/app-tools-a.min.js?v=68',
    toolsB: '/dist/app-tools-b.min.js?v=68',
    news: '/dist/app-news.min.js?v=68',
    extraTools: '/dist/extra-tools.min.js?v=68',
    agriTools: '/dist/agri-tools.min.js?v=68',
    priceCompare: '/dist/price-compare.min.js?v=68',
    liveAgri: '/dist/live-agri.min.js?v=68',
    farmManager: '/dist/farm-manager.min.js?v=68',
    diseaseSchemes: '/dist/disease-schemes.min.js?v=68',
    exports: '/dist/exports.min.js?v=68',
    adminPanel: '/dist/admin-panel.min.js?v=68',
    telemetry: '/dist/telemetry.min.js?v=68'
  };

  const EXTRA_IDS = new Set([
    'tool-rythu-bharosa', 'tool-cold-storage', 'tool-income-tax', 'tool-ppf', 'tool-epf',
    'tool-nps', 'tool-lumpsum', 'tool-stepup-sip', 'tool-swp', 'tool-hra', 'tool-gratuity',
    'tool-sgb-vs-gold', 'tool-breakeven', 'tool-roi-cagr', 'tool-plastering', 'tool-steel-weight',
    'tool-inverter-battery', 'tool-ac-tonnage', 'tool-rainwater', 'tool-loan-compare',
    'tool-ratio-prop', 'tool-binary-roman', 'tool-split-bill', 'tool-discount', 'tool-compound',
    'tool-crop-calendar', 'tool-kusum-solar', 'tool-vermicompost', 'tool-ppf-nps', 'tool-lumpsum-cagr',
    'tool-pmfby-insurance', 'tool-cgpa-percent', 'tool-ev-vs-petrol'
  ]);

  const AGRI_EXTRA_IDS = new Set([
    'tool-seed-rate', 'tool-irrigation', 'tool-crop-profit', 'tool-plant-population', 'tool-machinery-labour'
  ]);

  const loaded = new Set();
  const inflight = new Map();

  function loadScript(key) {
    if (loaded.has(key)) return Promise.resolve();
    if (inflight.has(key)) return inflight.get(key);
    const src = CHUNK_MAP[key];
    if (!src || typeof document === 'undefined') return Promise.resolve();

    const p = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => {
        loaded.add(key);
        inflight.delete(key);
        resolve();
      };
      s.onerror = () => {
        inflight.delete(key);
        reject(new Error(`Failed to load ${key}`));
      };
      document.head.appendChild(s);
    });
    inflight.set(key, p);
    return p;
  }

  function isExtraTool(toolId) {
    if (EXTRA_IDS.has(toolId)) return true;
    const list = global.AgroExtraTools?.CALCULATORS;
    return Array.isArray(list) && list.some((c) => c.id === toolId);
  }

  function needsForTool(toolId) {
    if (toolId === 'tool-calc') return false;
    if (toolId === 'tool-price-compare') return !global.AgroPriceCompare?.render;
    if (AGRI_EXTRA_IDS.has(toolId)) return !global.AgroAgriTools?.__fullLoaded;
    if (isExtraTool(toolId)) return !global.AgroExtraTools?.__fullLoaded;
    return typeof global.renderVaddiTool !== 'function' || typeof global.renderCottonTool !== 'function';
  }

  function ensureForTool(toolId) {
    if (toolId === 'tool-price-compare') return loadScript('priceCompare');
    if (AGRI_EXTRA_IDS.has(toolId)) return loadScript('agriTools');
    if (isExtraTool(toolId)) return loadScript('extraTools');
    return Promise.all([loadScript('toolsA'), loadScript('toolsB')]);
  }

  function ensureForSection(sectionId) {
    if (sectionId === 'weather' || sectionId === 'live-agri' || sectionId === 'mandi') {
      return global.AgroLiveAgri ? Promise.resolve() : loadScript('liveAgri');
    }
    if (sectionId === 'farm-manager') {
      return global.AgroFarmManager ? Promise.resolve() : loadScript('farmManager');
    }
    if (sectionId === 'crop-disease' || sectionId === 'schemes') {
      return global.AgroDiseaseSchemes ? Promise.resolve() : loadScript('diseaseSchemes');
    }
    if (sectionId === 'admin' || sectionId === 'feedback') {
      return global.AgroAdmin ? Promise.resolve() : loadScript('adminPanel');
    }
    return Promise.resolve();
  }

  function scheduleTelemetry() {
    if (typeof window === 'undefined' || loaded.has('telemetry')) return;
    let triggered = false;
    const fire = () => {
      if (triggered) return;
      triggered = true;
      ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((ev) => window.removeEventListener(ev, fire, { passive: true }));
      loadScript('telemetry').catch(() => {});
    };
    ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((ev) => window.addEventListener(ev, fire, { passive: true, once: true }));
  }

  global.AgroLazy = {
    load: loadScript,
    needsForTool,
    ensureForTool,
    ensureForSection,
    ensureNews: () => (typeof global.renderFarmersNewsHub === 'function' ? Promise.resolve() : loadScript('news')),
    ensureExports: () => (global.AgroExports ? Promise.resolve() : loadScript('exports'))
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'complete') scheduleTelemetry();
    else window.addEventListener('load', scheduleTelemetry, { once: true });
  }
})(typeof window !== 'undefined' ? window : globalThis);
