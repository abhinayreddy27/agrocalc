const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const rootDir = path.resolve(__dirname, '..');
const webRoot = path.join(rootDir, 'public');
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
];

function createDom() {
  const dom = new JSDOM(html, {
    url: 'https://agrocalcc.pages.dev/',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const { window } = dom;
  window.scrollTo = () => {};
  window.open = () => null;
  window.alert = () => {};
  window.confirm = () => true;
  window.print = () => {};
  window.matchMedia = () => ({ matches: false, addEventListener: () => {} });
  window.Notification = { permission: 'default', requestPermission: () => Promise.resolve('denied') };
  window.fetch = () => Promise.reject(new Error('offline-test'));
  for (const f of scriptFiles) {
    window.eval(fs.readFileSync(path.join(webRoot, f), 'utf8'));
  }
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  return dom;
}

console.log('=== AgroCalc 3.0 Edge-Case & Precision Validation Suite ===');

const dom = createDom();
const { window } = dom;
const { document } = window;

// 1. Validate extra-tools declarative registry against edge values (0, negative, empty, NaN, large numbers)
const extras = window.AgroExtraTools?.CALCULATORS || [];
assert.ok(extras.length >= 25, `Expected >=25 declarative calculators, got ${extras.length}`);

for (const calc of extras) {
  const zeroState = {};
  const negState = {};
  const largeState = {};
  const nanState = {};
  for (const inp of calc.inputs) {
    if (inp.type === 'select') {
      const firstOpt = Array.isArray(inp.options?.[0]) ? inp.options[0][0] : inp.options?.[0];
      zeroState[inp.id] = inp.value ?? firstOpt ?? '';
      negState[inp.id] = inp.value ?? firstOpt ?? '';
      largeState[inp.id] = inp.value ?? firstOpt ?? '';
      nanState[inp.id] = inp.value ?? firstOpt ?? '';
    } else if (inp.type === 'date' || inp.type === 'text') {
      zeroState[inp.id] = inp.value || '2026-01-01';
      negState[inp.id] = '';
      largeState[inp.id] = inp.value || '2026-12-31';
      nanState[inp.id] = 'invalid';
    } else {
      zeroState[inp.id] = 0;
      negState[inp.id] = -500;
      largeState[inp.id] = 10000000;
      nanState[inp.id] = NaN;
    }
  }

  for (const [label, st] of [['zero', zeroState], ['negative', negState], ['large', largeState], ['NaN', nanState]]) {
    const res = calc.calculate(st);
    assert.ok(res && typeof res.heroValue === 'string', `${calc.id} (${label}) missing heroValue`);
    assert.ok(!/\bNaN\b|\bInfinity\b|\bundefined\b/.test(res.heroValue), `${calc.id} (${label}) produced invalid heroValue: ${res.heroValue}`);
  }
}
console.log(`✓ Validated ${extras.length} declarative calculators across zero, negative, large (1 Cr), and NaN inputs`);

// 2. Test core calculators on edge inputs (0, empty, negative, decimals, large numbers)
const edgeTargets = [
  { id: 'tool-vaddi', inputs: { 'v-mode': 'direct', 'v-p': '0', 'v-r': '2', 'v-m-direct': '0' }, btn: '#btn-calc-vaddi' },
  { id: 'tool-vaddi', inputs: { 'v-mode': 'direct', 'v-p': '10000000', 'v-r': '1.5', 'v-m-direct': '12' }, btn: '#btn-calc-vaddi', expect: '1,18,00,000' },
  { id: 'tool-dharani', inputs: { 'dh-val': '0.25', 'dh-unit': 'acre', 'dh-rate': '1000000' }, btn: '#btn-run-dh', expect: '1,210 Gajalu' },
  { id: 'tool-dharani', inputs: { 'dh-val': '', 'dh-unit': 'gunta', 'dh-rate': '0' }, btn: '#btn-run-dh' },
  { id: 'tool-gst', inputs: { 'gst-amt': '0', 'gst-slab': '18' }, btn: '#btn-run-gst', expect: '₹0' },
  { id: 'tool-gst', inputs: { 'gst-amt': '12345.67', 'gst-slab': '18' }, btn: '#btn-run-gst', expect: '14,568' },
  { id: 'tool-fertilizer', inputs: { 'ft-acres': '6', 'ft-guntas': '0', 'ft-crop': 'custom', 'ft-cust-u': '6', 'ft-cust-d': '4', 'ft-cust-p': '1' }, btn: '#btn-run-ft', expect: 'High Dosage Alert' },
  { id: 'tool-spray', inputs: { 'sp-acres': '2', 'sp-guntas': '20', 'sp-tank-size': '16', 'sp-chem-dose': '200', 'sp-dose-unit': 'per_tank_ml' }, btn: '#btn-run-spray', expect: 'High Concentration Check' }
];

for (const t of edgeTargets) {
  window.openTool(t.id);
  for (const [elId, val] of Object.entries(t.inputs)) {
    const el = document.getElementById(elId);
    assert.ok(el, `Missing element #${elId} in ${t.id}`);
    el.value = val;
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
    el.dispatchEvent(new window.Event('change', { bubbles: true }));
  }
  const btn = document.querySelector(t.btn);
  if (btn) btn.click();
  const txt = document.getElementById('tool-view-content').textContent || '';
  assert.ok(!/\bNaN\b|\bInfinity\b|\bundefined\b/.test(txt), `${t.id} rendered invalid token for ${JSON.stringify(t.inputs)}`);
  if (t.expect) {
    assert.ok(txt.includes(t.expect), `${t.id} expected "${t.expect}" in output`);
  }
}
console.log('✓ Core calculators verified on 0, empty, decimal, 1-crore, and high-dosage safety boundaries');

// 3. Unit constant verification against rates.config.js
const u = window.AGRO_RATES_CONFIG.unitConstants;
assert.strictEqual(u.gunthaSqYd * u.acreGuntas, u.acreSqYd, '40 Guntas * 121 SqYd must equal 4840 SqYd');
assert.strictEqual(u.centSqYd * 100, u.acreSqYd, '100 Cents * 48.4 SqYd must equal 4840 SqYd');
assert.strictEqual(u.acreSqYd * 9, u.acreSqFt, '4840 SqYd * 9 must equal 43560 SqFt');
console.log('✓ Land unit conversion invariants (Guntha/Acre/Cent/SqYd/SqFt) verified');

dom.window.close();
console.log('=== All Edge-Case & Precision Validation Tests Passed ===');
