const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const rootDir = path.resolve(__dirname, '..');
const webRoot = fs.existsSync(path.join(rootDir, 'public', 'index.html'))
  ? path.join(rootDir, 'public')
  : rootDir;

const html = fs.readFileSync(path.join(webRoot, 'index.html'), 'utf8');
const scriptFiles = [
  'js/rates.config.js',
  'js/calculator-registry.js',
  'js/icons.js',
  'app.js',
  'js/core.js',
  'js/exports.js',
  'js/agri-tools.js',
  'js/extra-tools.js',
  'js/price-compare.js',
  'js/live-agri.js',
  'js/farm-manager.js',
  'js/disease-schemes.js',
  'js/admin-panel.js',
  'js/platform.js',
  'js/calc-shell.js'
].filter((f) => fs.existsSync(path.join(webRoot, f)));

function createDom(lang = 'en', online = true) {
  const dom = new JSDOM(html, {
    url: 'https://agrocalcc.pages.dev/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  window.localStorage.setItem('omni_lang', lang);
  window.scrollTo = () => {};
  window.open = () => null;
  window.alert = (msg) => { window.__lastAlert = msg; };
  window.confirm = () => true;
  window.print = () => {};
  window.matchMedia = () => ({ matches: false, addEventListener: () => {} });
  window.Notification = { permission: 'default', requestPermission: () => Promise.resolve('denied') };
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  window.fetch = () => Promise.reject(new Error('offline-test'));

  for (const f of scriptFiles) {
    window.eval(fs.readFileSync(path.join(webRoot, f), 'utf8'));
  }
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  return dom;
}

console.log('=== AgroCalc 2.0 Full 76-Tool & UX Regression Suite ===');

for (const lang of ['en', 'te']) {
  const dom = createDom(lang, true);
  const { window } = dom;
  const { document } = window;

  const cards = Array.from(document.querySelectorAll('#view-dashboard .dashboard-category[data-region-group] .tool-card[data-open]'));
  const uniqueIds = Array.from(new Set(cards.map((c) => c.getAttribute('data-open')).filter((id) => id && id.startsWith('tool-'))));
  assert.ok(uniqueIds.length >= 100, `Expected at least 100 tools (76 existing + 25 new), got ${uniqueIds.length}`);

  let checked = 0;
  for (const toolId of uniqueIds) {
    window.__lastAlert = null;
    window.openTool(toolId);
    const content = document.getElementById('tool-view-content');
    assert.ok(content.innerHTML.trim().length > 50, `[${lang}] ${toolId} rendered empty content`);

    const calcBtn = content.querySelector('.btn-calc-large, [id^="btn-run-"]');
    if (calcBtn) calcBtn.click();

    const text = content.textContent || '';
    assert.ok(!/\bNaN\b/.test(text), `[${lang}] ${toolId} produced NaN`);
    assert.ok(!/\bundefined\b/.test(text), `[${lang}] ${toolId} produced undefined`);
    assert.ok(!/\bInfinity\b/.test(text), `[${lang}] ${toolId} produced Infinity`);
    assert.ok(content.querySelector('.formula-explain-box'), `[${lang}] ${toolId} missing formula explanation`);
    assert.ok(content.querySelector('.result-export-bar'), `[${lang}] ${toolId} missing PDF/Excel export bar`);
    checked++;
  }
  console.log(`✓ [${lang}] Rendered & verified ${checked} calculators (+ formula box & exports)`);
  dom.window.close();
}

// Formula accuracy assertions (Existing 71 + 5 New Agri Tools)
{
  const dom = createDom('en', true);
  const { window } = dom;
  const { document } = window;

  // 1. Vaddi
  window.openTool('tool-vaddi');
  document.getElementById('v-mode').value = 'direct';
  document.getElementById('v-mode').dispatchEvent(new window.Event('change'));
  document.getElementById('v-p').value = '50000';
  document.getElementById('v-r').value = '2';
  document.getElementById('v-m-direct').value = '12';
  document.getElementById('v-d-direct').value = '0';
  document.getElementById('v-p').dispatchEvent(new window.Event('input'));
  assert.ok(document.getElementById('v-output').textContent.includes('62,000'), 'Vaddi failed');

  // 2. Paddy
  window.openTool('tool-paddy');
  document.getElementById('btn-run-paddy').click();
  assert.ok(document.getElementById('pd-qnt').textContent.includes('39.42 Qnt'), 'Paddy failed');

  // 3. Fertilizer
  window.openTool('tool-fertilizer');
  document.getElementById('btn-run-ft').click();
  assert.strictEqual(document.getElementById('ft-hero-bags').textContent.trim(), '8.6 Bags');

  // 4. Spray
  window.openTool('tool-spray');
  document.getElementById('btn-run-spray').click();
  assert.strictEqual(document.getElementById('sp-tot-tanks').textContent.trim(), '20 Pumps');

  // 5. Dharani
  window.openTool('tool-dharani');
  document.getElementById('dh-val').value = '1';
  document.getElementById('dh-unit').value = 'acre';
  document.getElementById('btn-run-dh').click();
  assert.ok(document.getElementById('dh-res-guntas').textContent.includes('40.000'), 'Dharani failed');

  // 6. Safe Standard Calc (2+3*4 = 14) + injection rejection
  window.openTool('tool-calc');
  ['2', '+', '3', '*', '4'].forEach((ch) => {
    const btn = document.querySelector(`.key[data-val="${ch}"]`) ||
      document.querySelector(`.key[data-action="${ch === '+' ? 'add' : 'multiply'}"]`);
    if (btn) btn.click();
  });
  document.querySelector('.key[data-action="equals"]').click();
  assert.strictEqual(document.getElementById('calc-result').textContent.trim(), '14');
  assert.throws(() => window.safeEvaluateMath('process.exit(1)'), /Invalid expression/);

  // 7. New Agri: Seed Rate (2 acres paddy @ 25kg = 50.00 KG)
  window.openTool('tool-seed-rate');
  assert.ok(document.getElementById('sr-output').textContent.includes('50.00 KG'), 'Seed Rate failed');

  // 8. New Agri: Irrigation
  window.openTool('tool-irrigation');
  assert.ok(document.getElementById('ir-output').textContent.includes('L/day'), 'Irrigation failed');

  // 9. New Agri: Crop Profit (75 * 2320 - 78000 = 96,000)
  window.openTool('tool-crop-profit');
  assert.ok(document.getElementById('cp-output').textContent.includes('96,000'), 'Crop Profit failed');

  // 10. New Agri: Plant Population
  window.openTool('tool-plant-population');
  assert.ok(document.getElementById('pp-output').textContent.includes('Plants'), 'Plant Population failed');

  // 11. New Agri: Machinery & Labour (6*1200 + 5500 + 4*700 + 10*450 = 20,000)
  window.openTool('tool-machinery-labour');
  assert.ok(document.getElementById('ml-output').textContent.includes('20,000'), 'Machinery & Labour failed');

  // 12. Validation check (negative number sets aria-invalid)
  const mlAc = document.getElementById('ml-ac');
  mlAc.value = '-5';
  mlAc.dispatchEvent(new window.Event('input'));
  assert.strictEqual(mlAc.getAttribute('aria-invalid'), 'true', 'Accessible validation failed');

  // 13. Recently used populated
  const recentCards = document.querySelectorAll('#recent-grid .tool-card');
  assert.ok(recentCards.length > 0, 'Recent calculators shelf did not populate');

  // 14. Search autocomplete
  const search = document.getElementById('tool-search');
  search.value = 'seed';
  search.dispatchEvent(new window.Event('input'));
  assert.strictEqual(document.getElementById('search-autocomplete').style.display, 'block', 'Autocomplete failed');

  // 15. PDF & Excel Blob export generators
  const pdfBlob = window.AgroExports.buildPdfBlob('Test', 'Sub', [{ heading: 'Sec', rows: [['K', 'V']] }]);
  const xlsBlob = window.AgroExports.buildExcelBlob('Sheet', ['Col1'], [['Val1']]);
  assert.ok(pdfBlob.size > 150, 'PDF blob too small');
  assert.ok(xlsBlob.size > 150, 'Excel blob too small');

  // 16. Security: Admin tab is hidden by default for normal users
  const adminPill = document.getElementById('pill-admin');
  assert.ok(adminPill && adminPill.style.display === 'none', 'Admin pill must be hidden for unauthenticated normal users');

  // 17. Search keywords (transliteration + no-results state)
  const searchInp = document.getElementById('tool-search');
  searchInp.value = 'bangaram';
  searchInp.dispatchEvent(new window.Event('input'));
  assert.strictEqual(document.querySelector('#view-dashboard .dashboard-category[data-region-group]:not(#favorites-section):not(#recent-section) .tool-card[data-open="tool-gold"]').style.display, 'flex', 'Transliterated search bangaram should show Gold card');
  searchInp.value = 'xyznonexistent999';
  searchInp.dispatchEvent(new window.Event('input'));
  assert.strictEqual(document.getElementById('search-no-results').style.display, 'block', 'No results message should display');
  searchInp.value = '';
  searchInp.dispatchEvent(new window.Event('input'));

  // 18. Deep link title/meta, disclaimer & Reset/Copy/WhatsApp bar
  window.openTool('tool-ssy');
  assert.ok(document.title.includes('Sukanya Samriddhi'), 'Per-calculator document.title must update');
  assert.ok(document.querySelector('.indicative-disclaimer-box'), 'Indicative disclaimer must render');
  assert.ok(document.querySelector('.config-asof-strip'), 'Rates as of strip must render');
  assert.ok(document.querySelector('[data-tool-reset]'), 'Reset button must render');

  // 19. Platform sections (Separate Weather & Mandi, Farm Manager, Crop Disease, Scheme Checker)
  window.openPlatformSection('weather');
  const wxTxt = document.getElementById('platform-view-content').textContent;
  assert.ok(wxTxt.includes('Village Weather') && !wxTxt.includes('Fetch Live Mandi Prices'), 'Weather view must be unmerged from Mandi');
  window.openPlatformSection('mandi');
  const mdTxt = document.getElementById('platform-view-content').textContent;
  assert.ok(mdTxt.includes('Fetch Live Mandi Prices') && !mdTxt.includes('Quick Telangana Towns'), 'Mandi view must be unmerged from Weather');
  window.openPlatformSection('farm-manager');
  const fmTxt = document.getElementById('platform-view-content').textContent;
  assert.ok(fmTxt.includes('My Farm Manager') && fmTxt.includes('Export JSON') && fmTxt.includes('Export CSV') && fmTxt.includes('Not backed up yet'), 'Farm Manager backup controls failed');
  window.openPlatformSection('crop-disease');
  assert.ok(document.getElementById('platform-view-content').textContent.includes('Paddy Leaf & Neck Blast'), 'Crop Disease failed');
  window.openPlatformSection('schemes');
  assert.ok(document.getElementById('platform-view-content').textContent.includes('PM-KISAN'), 'Scheme Checker failed');

  // 20. Daily-Life Price Comparison Calculator ("Which Is Cheaper?")
  window.openTool('tool-price-compare');
  const pcTxt = document.getElementById('pc-result-box').textContent;
  assert.ok(pcTxt.includes('5 kg Family Pack') && pcTxt.includes('BEST OVERALL VALUE'), 'Price compare default winner failed');
  const oilCmp = window.AgroPriceCompare.compareProducts([
    { name: 'Oil 1L', qty: 1, unit: 'l', price: 145 },
    { name: 'Oil 500ml', qty: 500, unit: 'ml', price: 78 }
  ]);
  assert.strictEqual(oilCmp.ok, true);
  assert.strictEqual(oilCmp.cheapest.name, 'Oil 1L');
  assert.ok(Math.abs(oilCmp.savingsPerUnit - 11) < 0.01, 'L vs ml normalization mismatch');
  const dozCmp = window.AgroPriceCompare.compareProducts([
    { name: '1 Dozen', qty: 1, unit: 'dozen', price: 60 },
    { name: '5 Pieces', qty: 5, unit: 'piece', price: 30 }
  ]);
  assert.strictEqual(dozCmp.ok && dozCmp.cheapest.name, '1 Dozen');
  const badMix = window.AgroPriceCompare.compareProducts([
    { name: 'Rice', qty: 1, unit: 'kg', price: 60 },
    { name: 'Oil', qty: 1, unit: 'l', price: 140 }
  ]);
  assert.strictEqual(badMix.ok, false);
  assert.strictEqual(badMix.incompatible, true);
  const badZero = window.AgroPriceCompare.compareProducts([
    { name: 'A', qty: 0, unit: 'kg', price: 60 },
    { name: 'B', qty: 1, unit: 'kg', price: 70 }
  ]);
  assert.strictEqual(badZero.ok, false);
  const packCmp = window.AgroPriceCompare.compareProducts([
    { name: 'Pack A', qty: 2, unit: 'packet', price: 50 },
    { name: 'Pack B', qty: 1, unit: 'packet', price: 30 }
  ]);
  assert.ok(packCmp.ok && packCmp.packWarning, 'Discrete pack assumption warning missing');

  // Advanced Shopping Intelligence: 5 products, BOGO, coupon min-order, delivery, wastage, combo & usage cost
  const advCmp = window.AgroPriceCompare.analyzeComparison([
    { name: 'BOGO Oil', qty: 1, unit: 'l', price: 165, buyX: 2, getY: 1, delivery: 40, freeDelAbove: 300 },
    { name: 'Sale Small', qty: 500, unit: 'ml', price: 90, salePrice: 80, discountPct: 10, delivery: 30, freeDelAbove: 200 },
    { name: 'Coupon Jar', qty: 2, unit: 'l', price: 310, couponValue: 25, couponMin: 250 },
    { name: 'Ineligible Coupon', qty: 1, unit: 'l', price: 140, couponValue: 30, couponMin: 200 },
    { name: 'Wastage Bulk', qty: 5, unit: 'l', price: 520, wastagePct: 20 }
  ], { targetQty: 3, targetUnit: 'l', useQty: 50, useUnit: 'ml', usesPerDay: 2 });
  assert.strictEqual(advCmp.ok, true);
  assert.strictEqual(advCmp.rows.length, 5);
  assert.strictEqual(advCmp.rows[0].freeDeliveryApplied, true, 'BOGO subtotal 330 must waive delivery >= 300');
  assert.strictEqual(advCmp.rows[3].couponEligible, false, 'Coupon below minOrder 200 must be ineligible');
  assert.strictEqual(advCmp.bestValue.name, 'BOGO Oil', 'BOGO Oil (110/L) must win best overall value');
  assert.strictEqual(advCmp.cheapestDiffersFromBest, true, 'Cheapest upfront bill (Sale Small 102) differs from best value (BOGO Oil 110/L)');
  assert.ok(advCmp.bestValue.pricePerUse > 0 && advCmp.bestValue.monthlyCost > 0 && advCmp.bestValue.yearlyCost > 0, 'Usage/month/year costs missing');
  assert.ok(advCmp.combo && advCmp.combo.ok && advCmp.combo.totalCost <= 330, 'Smart pack combo solver failed');

  console.log('✓ Formula accuracy, validation, exports, autocomplete, security, SEO & platform views verified');
  dom.window.close();
}

// Offline behavior test
{
  const dom = createDom('en', false);
  const { window } = dom;
  const { document } = window;
  assert.strictEqual(document.getElementById('offline-status-banner').style.display, 'block', 'Offline banner should display when offline');
  assert.ok(!document.getElementById('live-status-text').textContent.includes('Live Rates Active'), 'Must not fake live status when offline');
  assert.strictEqual(document.getElementById('ticker-gold').textContent.trim(), '–', 'Must not display hardcoded gold as live rate');
  window.openTool('tool-vaddi');
  const vStart = document.getElementById('v-start');
  const vEnd = document.getElementById('v-end');
  vStart.value = '2025-01-01';
  vEnd.value = '2026-11-14';
  vEnd.dispatchEvent(new window.Event('change', { bubbles: true }));
  assert.ok(document.getElementById('v-output').textContent.includes('72,433'), 'Calculators must work offline');
  console.log('✓ Offline fallback banner, honest rate status, and offline calculator execution verified');

  // Verify Unified SaaS Shell: 8 Popular Tiles, >=6 Category Cards, Category View, Themes, Font Scale, and Input Survival across Language Switch
  const qTiles = document.querySelectorAll('#quick-tiles-section .quick-tile-card');
  assert.strictEqual(qTiles.length, 6, 'Should render 6 popular calculators');
  assert.ok(!qTiles[0].textContent.includes('tool-vaddi'), 'Quick tile should display human-readable title, not raw ID');
  assert.ok(document.querySelectorAll('#category-tiles-section .cat-nav-card').length >= 6, 'Should render at least 6 category cards');
  window.AgroShell.openCategoryView('farm');
  assert.strictEqual(document.getElementById('category-tools-view').style.display, 'block', 'Category view should open');
  assert.ok(document.querySelectorAll('#category-tools-view .tool-card').length >= 10, 'Farm category should list farm calculators');

  window.AgroShell.applyThemeMode('amoled');
  assert.strictEqual(document.documentElement.getAttribute('data-theme'), 'amoled', 'AMOLED theme attribute should apply');
  window.AgroShell.applyFontScale(1.12);
  assert.strictEqual(document.documentElement.style.getPropertyValue('--font-scale'), '1.12', 'Font scale CSS variable should update');

  window.openTool('tool-vaddi');
  const pInput = document.getElementById('v-p');
  pInput.value = '250000';
  window.applyLang('te');
  assert.strictEqual(document.getElementById('v-p').value, '250000', 'Entered value must survive EN -> TE language switch');
  window.applyLang('en');
  assert.strictEqual(document.getElementById('v-p').value, '250000', 'Entered value must survive TE -> EN language switch');
  console.log('✓ SaaS shell (6 quick tiles, 7 categories, themes, font scale, EN<->TE input survival) verified');

  dom.window.close();
}

console.log('=== All 76-Tool & Platform Regression Checks Passed ===');
