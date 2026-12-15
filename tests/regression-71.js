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
  'js/calculator-modes.js',
  'js/calc-shell.js'
].filter((f) => fs.existsSync(path.join(webRoot, f)));

function createDom(lang = 'en', online = true, configure = () => {}) {
  const dom = new JSDOM(html, {
    url: 'https://agrocalcc.netlify.app/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  const { window } = dom;
  configure(window);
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
  const publicCatalog = require('../scripts/calculator-catalog.json');
  const compareToolIds = (a, b) => a.localeCompare(b, 'en');
  assert.deepStrictEqual(uniqueIds.toSorted(compareToolIds), Object.keys(publicCatalog).sort(compareToolIds), 'Public pages must cover the complete tool catalog');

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

{
  const dom = createDom('en', false);
  const { window } = dom;
  const { document } = window;
  assert.ok(window.AgroCore.matchesSearch('Village vaddi 40 వడ్డీ', 'వడ్డీ vaddi ౪౦'));
  window.openTool('tool-dharani');
  const nav = document.querySelector('.calculator-modes');
  assert.match(nav.querySelector('[aria-current]').textContent, /Dharani/);
  [...nav.querySelectorAll('button')].find((button) => /Joint Land Partition/.test(button.textContent)).click();
  assert.match(document.querySelector('.calculator-modes [aria-current]').textContent, /Joint Land Partition/);
  assert.ok(document.querySelector('[data-ad-placement]').hidden);
  assert.strictEqual(document.querySelector('[data-ad-content]').childElementCount, 0);
  const more = document.querySelector('[data-nav="more"]');
  more.click();
  assert.strictEqual(more.getAttribute('aria-expanded'), 'true');
  assert.strictEqual(document.activeElement.id, 'btn-settings-close');
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));
  assert.strictEqual(more.getAttribute('aria-expanded'), 'false');
  assert.strictEqual(document.activeElement, more);

  window.openPlatformSection('farm-manager');
  document.querySelector('[data-fm-tab="debts"]').click();
  const add = document.getElementById('farm-debt-form');
  add.elements.title.value = 'Regression seed loan';
  add.elements.principal.value = '1000';
  add.dispatchEvent(new window.Event('submit', { cancelable: true }));
  const payment = document.querySelector('[data-debt-index]');
  payment.elements.payment.value = '1001';
  payment.dispatchEvent(new window.Event('submit', { cancelable: true }));
  assert.strictEqual(window.AgroFarmManager.loadStore().debts[0].payments.length, 0);
  payment.elements.payment.value = '200.25';
  payment.dispatchEvent(new window.Event('submit', { cancelable: true }));
  assert.match(document.querySelector('.farm-debt-item strong').textContent, /799\.75/);
  assert.strictEqual(window.AgroFarmManager.loadStore().debts[0].payments[0].paise, 20025);
  let exported = null;
  window.AgroExports.triggerDownload = (blob, name) => { exported = { blob, name }; };
  document.getElementById('farm-debt-csv').click();
  assert.strictEqual(exported.name, 'agrocalc-debt-summary.csv');
  assert.strictEqual(exported.blob.type, 'text/csv;charset=utf-8');
  const compare = window.AgroExtraTools.CALCULATORS.find((tool) => tool.id === 'tool-loan-compare');
  const offer = compare.calculate({ p: 12000, r1: 0, m1: 6, f1: 0, r2: 0, m2: 12, f2: 100 });
  assert.match(offer.heroLabel, /Offer A saves ₹100/);
  assert.match(offer.heroValue, /Offer A EMI ₹2,000/);
  dom.window.close();
  console.log('✓ Calculator modes preserve tool IDs, advertisements stay disabled, and farm repayments persist in paise');
}

// Ask AgroCalc uses explicit units and leaves incomplete requests on the dashboard.
{
  const dom = createDom('en', false);
  const { window } = dom;
  const { document } = window;
  const ask = (query) => {
    document.getElementById('ask-agro-input').value = query;
    document.getElementById('ask-agro-form').dispatchEvent(new window.Event('submit', { cancelable: true }));
  };
  const value = (id) => document.getElementById(id).value;
  ask('2 lakhs loan');
  assert.match(document.getElementById('ask-agro-status').textContent, /annual interest/);
  ask('10 guntha ela gajalu');
  assert.strictEqual(value('dh-unit'), 'gunta');
  assert.strictEqual(value('dh-val'), '10');
  ask('2 lakhs loan 12 percent 3 years EMI');
  assert.deepStrictEqual(['ln-a', 'ln-r', 'ln-y', 'ln-extra'].map(value), ['200000', '12', '3', '0']);
  ask('౫౦,౦౦౦ ki 2 rupees vaddi 8 months');
  assert.deepStrictEqual(['v-p', 'v-r', 'v-mode', 'v-m-direct'].map(value), ['50000', '2', 'direct', '8']);
  dom.window.close();
  console.log('✓ Ask AgroCalc handles missing details, source units, Indian amounts and Telugu digits');
}

// Formula accuracy assertions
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
  assert.equal(document.getElementById('pd-gross-kg').textContent, '4000.00 kg');
  assert.equal(document.getElementById('pd-tare-kg').textContent, '58.00 kg');

  window.openTool('tool-water');
  document.getElementById('tank-l').value = '-1';
  document.getElementById('tank-l').dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal(document.getElementById('vl-tank-out').dataset.resultValid, 'false');

  window.openTool('tool-words');
  const amountInWords = document.getElementById('wrd-in');
  amountInWords.value = '-1249.5';
  amountInWords.dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.match(document.getElementById('wrd-result-area').textContent, /Minus One Thousand Two Hundred Forty Nine Rupees and Fifty Paise Only/);
  assert.match(document.getElementById('wrd-result-area').textContent, /-1,249\.5/);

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
  assert.strictEqual(document.getElementById('calc-expression').textContent, '2 + 3 × 4');
  const keypad = document.getElementById('tool-view-content');
  assert.strictEqual(keypad.querySelectorAll('[data-sci-toggle]').length, 0);
  assert.strictEqual(keypad.querySelectorAll('[data-calc-mode]').length, 2);
  keypad.querySelector('[data-action="clear"]').click();
  for (const digit of '100') keypad.querySelector(`[data-val="${digit}"]`).click();
  keypad.querySelector('[data-gst-rate]').value = '5';
  keypad.querySelector('[data-agro="gst"]').click();
  assert.equal(document.getElementById('calc-result').textContent, '105');
  assert.equal(document.getElementById('calc-expression').textContent, '(100) × 1.05');
  assert.ok(keypad.querySelector('[data-calc-recent]').textContent.includes('(100) × 1.05 = 105'));
  assert.strictEqual(document.querySelector('.app-sidebar [data-open="tool-calc"]').getAttribute('aria-current'), 'page');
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
  assert.ok(fmTxt.includes('My Farm') && fmTxt.includes('Export JSON') && fmTxt.includes('Export CSV') && fmTxt.includes('No file backup yet.'), 'Farm Manager backup controls failed');
  assert.ok(fmTxt.includes('Cloud sync is unavailable.') && !document.getElementById('btn-fm-sync'), 'Hosted view must disclose that cloud sync is unavailable');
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

(async () => {
  const dom = createDom('en', false);
  const { window } = dom;
  try {
    const input = window.document.getElementById('inp-json-restore');
    const restore = async (data) => {
      Object.defineProperty(input, 'files', {
        configurable: true,
        value: [{ size: 200, text: async () => JSON.stringify({ app: 'AgroCalc', data }) }]
      });
      input.dispatchEvent(new window.Event('change'));
      await new Promise((resolve) => setImmediate(resolve));
    };
    await restore({ omni_lang: 'te', omni_favorites: '{}' });
    assert.strictEqual(window.localStorage.getItem('omni_lang'), 'en');
    await restore({ omni_lang: 'te', omni_favorites: '["tool-dharani"]', unrelated_preference: 'unexpected' });
    assert.strictEqual(window.localStorage.getItem('omni_lang'), 'te');
    assert.strictEqual(window.localStorage.getItem('omni_favorites'), '["tool-dharani"]');
    assert.strictEqual(window.localStorage.getItem('unrelated_preference'), null);
    console.log('✓ Restore validates the entire backup and ignores unrelated storage keys');
  } finally {
    dom.window.close();
  }
  console.log('=== All calculator and platform regression checks passed ===');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});


(async () => {
  const dom = createDom('te', false, (window) => {
    window.SpeechRecognition = class {
      start() {
        assert.strictEqual(this.lang, 'te-IN');
        this.onresult({ results: [[{ transcript: 'వడ్డీ vaddi' }]] });
        this.onend();
      }
    };
  });
  const { window } = dom;
  const { document } = window;

  document.getElementById('voice-search-btn').click();
  assert.strictEqual(document.getElementById('tool-search').value, 'వడ్డీ vaddi');
  assert.strictEqual(document.getElementById('voice-search-btn').classList.contains('listening'), false);

  window.openTool('tool-paddy');
  const field = document.getElementById('pd-bags');
  assert.ok([...field.labels].some((label) => /[\u0c00-\u0c7f]/.test(label.textContent)), 'Paddy bag input must have a Telugu label');
  document.getElementById('btn-run-paddy').click();
  let copied = '';
  let shared = '';
  let exported = '';
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: {
    writeText(value) { copied = value; return Promise.resolve(); }
  } });
  window.open = (url) => { shared = String(url); };
  window.HTMLAnchorElement.prototype.click = function () { exported = this.download; };
  window.URL.createObjectURL = () => 'blob:report-fixture';
  window.URL.revokeObjectURL = () => {};
  document.querySelector('#tool-view-content [data-tool-copy]').click();
  assert.match(copied, /AgroCalc/);
  document.querySelector('#tool-view-content [data-tool-wa]').click();
  assert.ok(new URL(shared).hostname.endsWith('whatsapp.com') || new URL(shared).hostname === 'wa.me');
  document.querySelector('#tool-view-content [data-export-pdf]').click();
  assert.match(exported, /\.pdf$/);
  console.log('✓ Mock Telugu voice, labelled paddy form, calculator clipboard, share link and PDF download controls verified');
  await Promise.resolve();
  dom.window.close();
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
