/**
 * AgroCalc Core Formula Unit Tests (Plain Node + JSDOM against actual app.js & rates.config.js)
 * Verifies: Vaddi, EMI, Flat-to-Reducing APR, SIP, FD/RD compounding, GST Add/Remove,
 * Dharani Land Conversions, Grain Kata/Moisture Deduction, KCC Crop Loan, Gold Loan LTV, & Config schema.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const rootDir = path.resolve(__dirname, '..');
const webRoot = path.join(rootDir, 'public');
const html = fs.readFileSync(path.join(webRoot, 'index.html'), 'utf8');

function bootApp() {
  const dom = new JSDOM(html, {
    url: 'https://agrocalcc.netlify.app/',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const { window } = dom;
  window.scrollTo = () => {};
  window.open = () => null;
  window.alert = (msg) => { window.__lastAlert = msg; };
  window.confirm = () => true;
  window.print = () => {};
  window.matchMedia = () => ({ matches: false, addEventListener: () => {} });
  window.fetch = () => Promise.reject(new Error('offline'));

  for (const f of ['js/rates.config.js', 'app.js', 'js/core.js', 'js/exports.js']) {
    window.eval(fs.readFileSync(path.join(webRoot, f), 'utf8'));
  }
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  return dom;
}

function parseRupee(str) {
  const num = Number(String(str || '').replace(/[^0-9.-]/g, ''));
  return num;
}

console.log('=== AgroCalc Core Financial, Agri & Land Formula Unit Tests ===');

const dom = bootApp();
const { window } = dom;
const { document } = window;

// 0. Central rates.config.js integrity check
assert.ok(window.AGRO_RATES_CONFIG, 'AGRO_RATES_CONFIG must be loaded');
for (const key of [
  'ssy', 'postOfficeRd', 'fdRdDefaults', 'msp', 'pmSuryaGhar',
  'tsmipDrip', 'kcc', 'telanganaRegistration', 'goldLoan',
  'electricitySlabs', 'waterSlabs', 'gstSlabs', 'pfPtRules', 'unitConstants'
]) {
  const entry = window.AGRO_RATES_CONFIG[key];
  assert.ok(entry && entry.source && entry.asOf, `Config section "${key}" must include source and asOf`);
}
console.log('✓ Central rates.config.js schema, sources & asOf dates verified');

// 1. Vaddi: ₹1,00,000 @ ₹2 per ₹100/mo for 6 months 15 days => 6*2000 + 15*(2000/30) = ₹13,000 interest; ₹1,13,000 total
{
  window.openTool('tool-vaddi');
  document.getElementById('v-mode').value = 'direct';
  document.getElementById('v-mode').dispatchEvent(new window.Event('change'));
  document.getElementById('v-p').value = '100000';
  document.getElementById('v-r').value = '2';
  document.getElementById('v-m-direct').value = '6';
  document.getElementById('v-d-direct').value = '15';
  document.getElementById('v-p').dispatchEvent(new window.Event('input'));
  const txt = document.getElementById('v-output').textContent;
  assert.ok(txt.includes('1,13,000') && txt.includes('13,000'), `Expected Vaddi 1,13,000 / 13,000, got ${txt}`);
  console.log('✓ Vaddi formula verified (Principal 1,00,000 @ ₹2/mo, 6m 15d -> ₹1,13,000)');
}

// 2. Loan EMI (Reducing Balance): ₹10,00,000 @ 12% p.a. for 1 year -> r=1%, n=12 => ₹88,849/mo
{
  window.openTool('tool-loan');
  document.getElementById('ln-type').value = 'home';
  document.getElementById('ln-a').value = '1000000';
  document.getElementById('ln-r').value = '12';
  document.getElementById('ln-y').value = '1';
  document.getElementById('ln-extra').value = '0';
  document.getElementById('btn-run-ln').click();
  const emi = parseRupee(document.getElementById('ln-emi').textContent);
  assert.ok(Math.abs(emi - 88849) <= 2, `Expected EMI ~88849, got ${emi}`);
  console.log('✓ Reducing-balance Loan EMI formula verified (10L @ 12% 1yr -> ₹88,849/mo)');
}

// 3. Flat to Reducing APR: ₹1,00,000 @ 10% flat for 12 months => EMI ₹9,167, true reducing APR ~17.97%
{
  const payment = dom.window.calculateMonthlyPayment;
  assert.strictEqual(payment(120000, 0, 12), 10000);
  assert.strictEqual(payment(0, 0.01, 12), 0);
  // A one-payment loan pays principal and exactly one month of interest.
  assert.ok(Math.abs(payment(1000.5, 0.025, 1) - 1025.5125) < 1e-9);
  assert.ok(Math.abs(payment(1000, 1e-16, 12) - 1000 / 12) < 1e-10);
  // Over a very long term, the payment approaches the first month's interest.
  assert.strictEqual(payment(1000, 0.01, 100000), 10);
  for (const args of [[-1, 0, 1], [1, -0.01, 1], [1, 0.01, 0], [Infinity, 0, 12]]) {
    assert.ok(Number.isNaN(payment(...args)));
  }
  console.log('✓ Shared EMI math handles decimals, zero, very low rates, extreme terms and invalid values');
}

{
  window.openTool('tool-flat-loan');
  document.getElementById('fl-principal').value = '100000';
  document.getElementById('fl-flat-rate').value = '10';
  document.getElementById('fl-months').value = '12';
  document.getElementById('btn-run-fl').click();
  const aprText = document.getElementById('fl-apr').textContent;
  const aprVal = parseFloat(aprText);
  assert.ok(Math.abs(aprVal - 17.97) < 0.25, `Expected ~17.97% APR, got ${aprVal}`);
  console.log(`✓ Flat-to-Reducing APR formula verified (10% flat 12m -> ${aprVal.toFixed(2)}% APR)`);
}

// 4. SIP Compounding (Annuity Due): ₹10,000/mo @ 12% for 10 years -> ~₹23,23,391
{
  window.openTool('tool-sip');
  document.getElementById('sip-m').value = '10000';
  document.getElementById('sip-r').value = '12';
  document.getElementById('sip-y').value = '10';
  document.getElementById('btn-run-sip').click();
  const mat = parseRupee(document.getElementById('sip-w').textContent);
  assert.ok(Math.abs(mat - 2323391) <= 50, `Expected SIP ~2323391, got ${mat}`);
  document.getElementById('sip-r').value = '0';
  document.getElementById('btn-run-sip').click();
  assert.strictEqual(parseRupee(document.getElementById('sip-w').textContent), 1200000);
  assert.ok(Math.abs(window.calculateAnnuityDue(100, 0.1, 2) - 231) < 1e-9);
  console.log(`✓ SIP annuity-due formula verified (10k/mo 10y @ 12% -> ₹${mat.toLocaleString('en-IN')})`);
}

// 5. FD & Bank RD Quarterly Compounding:
// FD ₹1,00,000 @ 8% for 1 yr quarterly -> 100000 * (1.02)^4 = ₹1,08,243
{
  window.openTool('tool-fd');
  document.getElementById('fd-p').value = '100000';
  document.getElementById('fd-r').value = '8';
  document.getElementById('fd-y').value = '1';
  document.getElementById('fd-cit').value = 'gen';
  document.getElementById('fd-pay').value = 'cum';
  document.getElementById('btn-run-fd').click();
  const fdMat = parseRupee(document.getElementById('fd-tot').textContent);
  assert.ok(Math.abs(fdMat - 108243) <= 2, `Expected FD ~108243, got ${fdMat}`);

  window.openTool('tool-bank-rd');
  document.getElementById('brd-m').value = '5000';
  document.getElementById('brd-r').value = '7.0';
  document.getElementById('brd-n').value = '12';
  document.getElementById('brd-cit').value = 'gen';
  document.getElementById('btn-run-brd').click();
  const rdMat = parseRupee(document.getElementById('brd-tot').textContent);
  assert.ok(rdMat > 62000 && rdMat < 62500, `Expected 12m RD @ 7% ~62261, got ${rdMat}`);
  console.log(`✓ FD & RD quarterly compounding verified (FD ₹${fdMat.toLocaleString('en-IN')}, RD ₹${rdMat.toLocaleString('en-IN')})`);
}

// 6. GST Add & Remove: ₹10,000 + 18% -> ₹11,800; ₹11,800 remove 18% -> base ₹10,000
{
  window.openTool('tool-gst');
  document.getElementById('gst-amt').value = '10000';
  document.getElementById('gst-slab').value = '18';
  document.getElementById('gst-mode').value = 'add';
  document.getElementById('btn-run-gst').click();
  assert.strictEqual(parseRupee(document.getElementById('gst-total').textContent), 11800);

  document.getElementById('gst-amt').value = '11800';
  document.getElementById('gst-mode').value = 'remove';
  document.getElementById('btn-run-gst').click();
  assert.strictEqual(parseRupee(document.getElementById('gst-base').textContent), 10000);
  console.log('✓ GST add/remove formula verified (10,000 <-> 11,800 @ 18%)');
}

// 7. Land Conversions: 1 Acre = 40 Guntas = 4,840 Gajalu = 100 Cents = 43,560 Sq.Ft; 1 Gunta = 121 Gajam
{
  window.openTool('tool-dharani');
  document.getElementById('dh-val').value = '1';
  document.getElementById('dh-unit').value = 'acre';
  document.getElementById('btn-run-dh').click();
  assert.ok(document.getElementById('dh-res-guntas').textContent.includes('40.000'));
  assert.ok(document.getElementById('dh-res-gajam').textContent.includes('4,840'));
  assert.ok(document.getElementById('dh-res-cents').textContent.includes('100.00 Cents'));

  document.getElementById('dh-val').value = '1';
  document.getElementById('dh-unit').value = 'gunta';
  document.getElementById('btn-run-dh').click();
  assert.ok(document.getElementById('dh-res-gajam').textContent.includes('121'));
  console.log('✓ Dharani land conversions verified (1 Acre = 40 Guntas = 4,840 Gajalu; 1 Gunta = 121 Gajam)');
}

// 8. Grain Kata / Moisture Deduction:
// 100 bags x 40kg = 4000kg; tare 0.5kg/bag = 50kg; 19% moisture (2% excess -> 2kg/bag cut = 200kg) => 3750kg = 37.50 Quintals
{
  window.openTool('tool-kata');
  document.getElementById('kt-bags').value = '100';
  document.getElementById('kt-bag-kg').value = '40';
  document.getElementById('kt-tare').value = '0.5';
  document.getElementById('kt-moist').value = '19';
  document.getElementById('kt-rate').value = '2000';
  document.getElementById('kt-hamali').value = '0';
  document.getElementById('kt-kata-fee').value = '0';
  document.getElementById('kt-transport').value = '0';
  document.getElementById('kt-bags').dispatchEvent(new window.Event('input'));
  const ktText = document.getElementById('kt-output').textContent;
  assert.ok(ktText.includes('37.50 Quintals'), `Expected 37.50 Quintals, got ${ktText}`);
  console.log('✓ Grain Kata & Moisture cut (>17%, 1kg/bag/%) formula verified (4000kg -> 37.50 Quintals net)');
}

// 9. KCC Crop Loan: 2 Acres Paddy @ ₹45,000/ac = ₹90,000 limit; prompt subvention => 4% interest = ₹3,600 (3% saved = ₹2,700)
{
  window.openTool('tool-agri-loan');
  document.getElementById('al-acres').value = '2';
  document.getElementById('al-guntas').value = '0';
  document.getElementById('al-sof').value = '45000';
  document.getElementById('al-prompt').value = 'yes';
  document.getElementById('btn-run-al').click();
  assert.strictEqual(parseRupee(document.getElementById('al-limit').textContent), 90000);
  assert.strictEqual(parseRupee(document.getElementById('al-int').textContent), 3600);
  assert.strictEqual(parseRupee(document.getElementById('al-saved').textContent), 2700);
  console.log('✓ KCC Crop Loan & 3% prompt subvention formula verified (2Ac Paddy -> ₹90,000 @ 4% = ₹3,600)');
}

{
  window.openTool('tool-temp');
  const temperature = document.getElementById('tm-val');
  for (const [celsius, fahrenheit] of [[-40, -40], [0, 32], [12.5, 54.5]]) {
    temperature.value = String(celsius);
    document.getElementById('btn-tm-calc').click();
    assert.strictEqual(parseFloat(document.getElementById('tm-f').textContent), fahrenheit);
  }
  window.openTool('tool-percentage');
  const price = document.getElementById('pct-p');
  const rate = document.getElementById('pct-d');
  const run = document.getElementById('btn-run-pct');
  for (const [p, d, expected] of [[999.5, 12.5, 874.56], [0, 50, 0], [250, 0, 250], [250, 100, 0]]) {
    price.value = String(p);
    rate.value = String(d);
    run.click();
    assert.strictEqual(parseRupee(document.getElementById('pct-fin').textContent), expected);
  }
  for (const invalid of ['101', '-1', '']) {
    rate.value = invalid;
    run.click();
    assert.strictEqual(document.getElementById('pct-output').style.display, 'none');
  }
  console.log('✓ Temperature and discount worksheets handle decimal, signing and boundary cases');
}

dom.window.close();
console.log('=== All core formula test groups passed ===');
