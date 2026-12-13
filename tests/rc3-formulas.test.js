const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const catalog = require('../scripts/calculator-catalog.json');

const root = path.join(__dirname, '..');
const publicFile = (name) => path.join(root, 'public', name);
const dom = new JSDOM(fs.readFileSync(publicFile('index.html'), 'utf8'), {
  url: 'https://agrocalcc.pages.dev/', runScripts: 'outside-only'
});
const { window } = dom;
window.fetch = () => Promise.reject(new Error('offline fixture'));
window.scrollTo = () => {};
window.alert = () => {};
window.matchMedia = () => ({ matches: false, addEventListener() {} });
for (const script of ['js/rates.config.js', 'js/icons.js', 'app.js', 'js/core.js', 'js/agri-tools.js', 'js/price-compare.js']) {
  window.eval(fs.readFileSync(publicFile(script), 'utf8'));
}
window.eval(fs.readFileSync(publicFile('js/extra-tools.js'), 'utf8'));
const calculators = new Map(window.AgroExtraTools.CALCULATORS.map((tool) => [tool.id, tool]));
const evidence = new Map();

function check(slug, scenario, expected, observed) {
  const id = 'tool-' + slug;
  assert.ok(Object.hasOwn(catalog, id), id);
  const cases = evidence.get(id) || [];
  cases.push({ scenario, expected, observed });
  evidence.set(id, cases);
  assert.equal(observed, expected, `${slug}: ${scenario}`);
}
function test(slug, input, expected, metric) {
  const calculator = calculators.get('tool-' + slug);
  const result = calculator.calculate(input);
  check(slug, JSON.stringify(input), expected, metric ? result.metrics.find(([label]) => label === metric)?.[1] : result.heroValue);
}

try {
  test('break-even', { fixed: 100, price: 12.5, varCost: 10 }, '40 Units');
  test('break-even', { fixed: 1, price: 12.5, varCost: 10 }, '1 Units');
  test('break-even', { fixed: 0, price: 5, varCost: 2 }, '0 Units');
  test('break-even', { fixed: 1, price: 5, varCost: 5 }, '—');
  test('break-even', { fixed: -1, price: 5, varCost: 2 }, '—');
  test('break-even', { fixed: 1e30, price: 5, varCost: 2 }, '—');

  test('roi', { invested: 100, returned: 121, years: 2 }, '10.00% p.a.');
  test('roi', { invested: 100, returned: 0, years: 2 }, '-100.00% p.a.');
  test('roi', { invested: 100, returned: 81, years: 2 }, '-10.00% p.a.');
  test('roi', { invested: 0, returned: 121, years: 2 }, '—');
  test('roi', { invested: 1e300, returned: 1.21e300, years: 2 }, '10.00% p.a.');
  test('cagr', { startVal: 100, endVal: 144, years: 2 }, '20.00% p.a.');
  test('cagr', { startVal: 100, endVal: 0, years: 2 }, '-100.00% p.a.');
  test('cagr', { startVal: 100, endVal: -1, years: 2 }, '—');
  test('cagr', { startVal: 100, endVal: 200, years: 0 }, '—');
  test('cagr', { startVal: 1, endVal: 1e308, years: 0.5 }, '—');

  test('fraction-ratio', { a: 1.5, b: 2.5, c: 3 }, 'X = 5');
  test('fraction-ratio', { a: 1.5, b: 2.5, c: 3 }, '3 : 5', 'Simplified Ratio');
  test('fraction-ratio', { a: 1.5, b: -2.5, c: 3 }, '-3 : 5', 'Simplified Ratio');
  test('fraction-ratio', { a: 0, b: 3, c: 0 }, 'No unique X');
  test('fraction-ratio', { a: 0, b: 3, c: 1 }, 'No solution');
  test('fraction-ratio', { a: 1.5, b: 0, c: 3 }, '—');
  test('fraction-ratio', { a: 1e200, b: 2e200, c: 3 }, 'X = 6');

  test('number-base', { dec: 255 }, '0b11111111');
  test('number-base', { dec: 3999 }, 'MMMCMXCIX', 'Roman Numeral');
  test('number-base', { dec: 0 }, 'N/A (1–3999)', 'Roman Numeral');
  test('number-base', { dec: 12.5 }, '—');
  test('number-base', { dec: -1 }, '—');
  test('number-base', { dec: 9_007_199_254_740_992 }, '—');

  test('group-split', { people: 3, exp1: 10, exp2: 0, exp3: 0 }, '₹3.33');
  test('group-split', { people: 2, exp1: 10, exp2: 5, exp3: 0 }, 'Owes ₹2.5', 'Person 2 Balance');
  test('group-split', { people: 2, exp1: 0, exp2: 0, exp3: 0 }, '₹0');
  test('group-split', { people: 2.5, exp1: 10, exp2: 5, exp3: 0 }, '—');
  test('group-split', { people: 2, exp1: Number.MAX_VALUE, exp2: Number.MAX_VALUE, exp3: 0 }, '—');

  test('discount', { mrp: 999.5, disc1: 12.5, disc2: 10 }, '₹787.11');
  test('discount', { mrp: 100, disc1: 50, disc2: 50 }, '₹25');
  test('discount', { mrp: 100, disc1: 100, disc2: 0 }, '₹0');
  test('discount', { mrp: -1, disc1: 25, disc2: 0 }, '—');
  test('discount', { mrp: 100, disc1: 101, disc2: 0 }, '—');
  test('discount', { mrp: 100, disc1: -1, disc2: 0 }, '—');

  test('compound', { p: 10000, r: 20, t: 1, n: '4' }, '₹12,155');
  test('compound', { p: 10000, r: 0, t: 10, n: '12' }, '₹10,000');
  test('lumpsum', { amount: 10000, rate: 10, years: 2 }, '₹12,100');
  test('lumpsum', { amount: 10000, rate: 0, years: 10 }, '₹10,000');
  test('rainwater', { sqft: 1000, rainMm: 1000, coeff: '0.6' }, '55,742 L');
  test('rainwater', { sqft: 1000, rainMm: 0, coeff: '0.85' }, '0 L');
  for (const [expression, expected] of [['7*8', 56], ['-2.5*4', -10], ['(5+7)*2', 24], ['0/10', 0], ['1e150*2', 2e150]]) {
    check('calc', expression, expected, window.safeEvaluateMath(expression));
  }
  const evaluationError = (expression) => {
    try { window.safeEvaluateMath(expression); return ''; }
    catch (error) { return error.message; }
  };
  check('calc', 'one', 'Invalid expression', evaluationError('one'));
  check('calc', '1/0', 'Div0', evaluationError('1/0'));
  const existingIds = new Set(evidence.keys());
  require('./rc4-extra-fixtures')(test);
  const container = window.document.getElementById('tool-view-content');
  const interact = (slug, renderer, inputs, run, output, expected, language = 'en') => {
    renderer(container, language === 'te');
    for (const [id, value] of Object.entries(inputs)) {
      const field = window.document.getElementById(id);
      assert.ok(field, slug + ' missing input ' + id);
      field.value = value;
      field.dispatchEvent(new window.Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    }
    for (const button of Array.isArray(run) ? run : run ? [run] : []) window.document.getElementById(button).click();
    const result = output.startsWith('#') ? container.querySelector(output) : window.document.getElementById(output);
    assert.ok(result, slug + ' missing result ' + output);
    check(slug, JSON.stringify({ inputs, run, output, language }), expected,
      result.style.display === 'none' ? 'Hidden' : result.textContent.trim());
  };
  require('./rc4-ui-fixtures')(window, interact);
  const rc4Ids = new Set(evidence.keys());
  require('./rc5-fixtures')(window, interact, check);
  for (const [id, cases] of evidence) {
    if (!existingIds.has(id)) for (const entry of cases) entry.release = rc4Ids.has(id) ? 'RC4' : 'RC5';
  }
  const land = { 'dh-val': '1', 'dh-unit': 'acre', 'dh-rate': '100000', 'dh-fee-rate': '6.25', 'dh-extra-fee': '250' };
  interact('dharani', window.renderDharaniTool, land, 'btn-run-dh', 'dh-res-guntas', '40.000 Guntas');
  interact('dharani', window.renderDharaniTool, land, 'btn-run-dh', 'dh-res-stamp', '₹6,500');
  interact('dharani', window.renderDharaniTool, { ...land, 'dh-fee-rate': '', 'dh-extra-fee': '' }, 'btn-run-dh', 'dh-res-stamp', '—');
  interact('dharani', window.renderDharaniTool, { ...land, 'dh-fee-rate': '101' }, 'btn-run-dh', 'dh-output', 'Hidden');
  for (const entry of evidence.get('tool-dharani')) entry.release = 'Local';
  interact('dharani', window.renderDharaniTool, { ...land, 'dh-val': '2.5', 'dh-unit': 'gunta' }, 'btn-run-dh', 'dh-res-gajam', '302.5 Gajalu');
  interact('dharani', window.renderDharaniTool, { ...land, 'dh-val': '0' }, 'btn-run-dh', 'dh-output', 'Hidden');
  interact('dharani', window.renderDharaniTool, { ...land, 'dh-val': '-1' }, 'btn-run-dh', 'dh-output', 'Hidden');
  const partition = { 'lp-acres': '1', 'lp-guntas': '10', 'lp-shares': '4', 'lp-road': '0', 'lp-fr-rate': '0', 'lp-bk-rate': '0' };
  interact('land-partition', window.renderLandPartitionTool, partition, 'btn-run-lp', 'lp-share-gajam', '1,512.50 sq yd (13,612.50 sq ft)');
  interact('land-partition', window.renderLandPartitionTool, { ...partition, 'lp-fr-rate': '2.5', 'lp-bk-rate': '2' }, 'btn-run-lp', 'lp-comp-cash', '₹378.13 (or +189.06 sq yd to back share)');
  interact('land-partition', window.renderLandPartitionTool, { ...partition, 'lp-shares': '0' }, 'btn-run-lp', 'lp-output', 'Hidden');
  interact('land-partition', window.renderLandPartitionTool, { ...partition, 'lp-shares': '2.5' }, 'btn-run-lp', 'lp-output', 'Hidden');
  interact('land-partition', window.renderLandPartitionTool, { ...partition, 'lp-acres': '1e308' }, 'btn-run-lp', 'lp-output', 'Hidden');
  interact('layout', window.renderLayoutTool, { 'ly-acres': '1e308', 'ly-guntas': '0' }, 'btn-run-ly', 'ly-output', 'Hidden');
  const paddyWeight = { 'pd-bags': '3', 'pd-weight': '40', 'pd-tare': '580', 'pd-moisture': '2',
    'pd-rate': '2461', 'pd-expenses': '0' };
  // (120 kg – 1.74 kg of sacks) × 0.98 = 115.8948 kg = 1.158948 quintals.
  interact('paddy', window.renderPaddyTool, paddyWeight, 'btn-run-paddy', 'pd-qnt', '1.16 Qnt (115.89 kg)');
  interact('converter', window.renderConverterTool, { 'uc-c': 'temperature', 'uc-f': '°F', 'uc-t': '°C', 'uc-v': '212' }, null, 'uc-res', '100 °C');
  interact('converter', window.renderConverterTool, { 'uc-c': 'energy', 'uc-f': 'kWh', 'uc-t': 'kJ', 'uc-v': '2' }, null, 'uc-res', '7200 kJ');
  interact('converter', window.renderConverterTool, { 'uc-c': 'data', 'uc-f': 'MiB', 'uc-t': 'bytes', 'uc-v': '1' }, null, 'uc-res', '1048576 bytes');
  interact('converter', window.renderConverterTool, { 'uc-c': 'temperature', 'uc-f': 'K', 'uc-t': '°C', 'uc-v': '-1' }, null, 'uc-res', '—');
  console.log(`✓ ${[...evidence.values()].flat().length} independent checks across ${evidence.size} calculator implementations`);
} finally {
  dom.window.close();
}

{
  const baseline = {
    vaddi: '₹50,000 at ₹2 per ₹100 × 12 months → ₹62,000 total',
    loan: '₹1,000,000 at 12% for 12 months → ₹88,849 within ±₹2',
    'flat-loan': '10% flat for 12 months → approximately 17.97% reducing APR',
    sip: '₹10,000/month at 0% for 120 months → ₹1,200,000',
    fd: '₹100,000 at 8% compounded quarterly for 1 year → ₹108,243',
    'bank-rd': 'Quarterly recurrence vector → ₹62,311',
    gst: '₹10,000 × 1.18 = ₹11,800. Reverse recovers ₹10,000',
    dharani: '1 acre → 40 guntas and 4,840 sq yd',
    kata: '4,000 kg gross with moisture/tare deductions → 37.50 quintals',
    'agri-loan': 'Two acres at ₹45,000/acre → ₹90,000 principal and ₹3,600 illustrative interest',
    temp: '−40°C → −40°F. 0°C → 32°F. 12.5°C → 54.5°F',
    percentage: '₹999.50 at 12.5% → ₹874.56 displayed',
    'loan-compare': '₹12,000 at 0% for 6 months → ₹2,000/month for the lower-total-cost offer',
    'seed-rate': '2 acres × 25 kg/acre → 50.00 kg',
    'crop-profit': '75 quintals × ₹2,320 less ₹78,000 costs → ₹96,000',
    'machinery-labour': '6 × ₹1,200 + ₹5,500 + 4 × ₹700 + 10 × ₹450 → ₹20,000'
  };
  const missing = Object.keys(catalog).filter((id) => !evidence.has(id) && !Object.hasOwn(baseline, id.slice(5)));
  assert.deepEqual(missing, [], 'Every calculator must have independent expected-result coverage');
  console.log(`✓ Independent expected-result coverage: ${Object.keys(catalog).length} calculator capabilities`);
  if (!process.argv.includes('--update-matrix')) process.exit(0);

  const clean = (value) => String(value).replaceAll('|', '\\|');
  const headers = [
    '## 107-calculator validation matrix',
    '',
    'An independent pass here means one or more expected-value cases ran. It does not establish complete input or policy coverage. Existing tests are linked above. Cases are displayed in each calculator’s output units.',
    '',
    '| Calculator ID | Evidence | Expected | Observed |',
    '| --- | --- | --- | --- |'
  ];
  const rows = Object.keys(catalog).map((id) => {
    const cases = evidence.get(id);
    const previous = baseline[id.slice(5)];
    if (cases) return `| \`${id}\` | ${cases.length} ${cases[0].release || 'RC3'} cases | ${cases.map((row) => clean(row.expected)).join(' / ')} | ${cases.map((row) => clean(row.observed)).join(' / ')} |`;
    if (previous) return `| \`${id}\` | Existing independent case | ${previous} | Verified by existing assertions |`;
    return `| \`${id}\` | Independent verification open | — | — |`;
  });
  const examples = [...evidence.entries()].flatMap(([id, cases]) => [
    `### ${id}`, '', ...cases.map(({ scenario, expected, observed }) => `- \`${scenario}\` → expected ${expected}, observed ${observed}`), ''
  ]);
  const file = path.join(root, 'CALCULATION_VALIDATION.md');
  const intro = fs.readFileSync(file, 'utf8').split('## 107-calculator validation matrix')[0].trimEnd();
  fs.writeFileSync(file, [intro, '', ...headers, ...rows, '', '## Independent fixture inputs', '', ...examples].join('\n') + '\n');
}
