const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const esbuild = require('esbuild');

const rootDir = path.resolve(__dirname, '..');
const webRoot = path.join(rootDir, 'public');

console.log('=== AgroCalc 3.0 SEO, Farm Debt/Passbook & Edge Functions Suite ===');

// 1. SEO Landing Pages & Sitemap Validation
const seoSlugs = [
  'vaddi-calculator',
  'gunta-to-gajam',
  'acre-to-gunta',
  'paddy-calculator',
  'mirchi-kaata',
  'meter-vaddi',
  'fertilizer-calculator',
  'gold-calculator',
  'land-partition'
];

const sitemap = fs.readFileSync(path.join(webRoot, 'sitemap.xml'), 'utf8');
assert.ok(sitemap.includes('https://agrocalcc.pages.dev/</loc>'), 'Sitemap missing root URL');
assert.ok(sitemap.includes('https://agrocalcc.pages.dev/gold-silver-rates</loc>'), 'Sitemap missing bullion URL');

const seenTitles = new Set();
const seenDescriptions = new Set();

for (const slug of seoSlugs) {
  assert.ok(sitemap.includes(`https://agrocalcc.pages.dev/${slug}</loc>`), `Sitemap missing ${slug}`);
  const filePath = path.join(webRoot, `${slug}.html`);
  assert.ok(fs.existsSync(filePath), `Missing SEO page ${slug}.html`);

  const html = fs.readFileSync(filePath, 'utf8');
  const dom = new JSDOM(html, { url: `https://agrocalcc.pages.dev/${slug}`, runScripts: 'outside-only' });
  const doc = dom.window.document;
  dom.window.eval(fs.readFileSync(path.join(webRoot, 'js', 'seo-widget.js'), 'utf8'));
  dom.window.AgroSeoWidget.initSeoPage();

  const title = doc.title.trim();
  assert.ok(title.length > 15, `${slug} title too short`);
  assert.ok(!seenTitles.has(title), `Duplicate title in ${slug}`);
  seenTitles.add(title);

  const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content') || '';
  assert.ok(desc.length > 40, `${slug} meta description too short`);
  assert.ok(!seenDescriptions.has(desc), `Duplicate meta description in ${slug}`);
  seenDescriptions.add(desc);

  const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
  assert.strictEqual(canonical, `https://agrocalcc.pages.dev/${slug}`, `${slug} canonical mismatch`);

  const ldScripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
  assert.ok(ldScripts.length >= 2, `${slug} must include WebApplication and FAQPage JSON-LD`);
  const schemas = ldScripts.map((s) => JSON.parse(s.textContent));
  assert.ok(schemas.some((s) => s['@type'] === 'WebApplication'), `${slug} missing WebApplication schema`);
  assert.ok(schemas.some((s) => s['@type'] === 'FAQPage'), `${slug} missing FAQPage schema`);

  assert.ok(/[\u0C00-\u0C7F]/.test(doc.body.textContent), `${slug} missing Telugu content`);
  assert.ok(doc.querySelector('meta[name="google-site-verification"]'), `${slug} missing google-site-verification meta`);
  assert.ok(doc.querySelector('meta[property="og:title"]'), `${slug} missing Open Graph title`);
  assert.ok(doc.querySelector('script[src*="telemetry.js"], script[src*="lazy-loader"]'), `${slug} missing telemetry loader`);
  assert.ok(doc.querySelector('a[href^="./?tool="]'), `${slug} missing deep link back to full SPA calculator`);
  assert.ok(doc.querySelector('a[href="./index.html"]'), `${slug} missing link to index.html`);

  const mainTextBefore = doc.getElementById('seo-main').textContent.trim();
  assert.ok(mainTextBefore && mainTextBefore !== '--', `${slug} inline calculator failed initial compute`);
  const rowsCount = doc.querySelectorAll('#seo-rows .breakdown-table-row').length;
  assert.ok(rowsCount >= 2, `${slug} should render breakdown rows`);

  const firstInput = doc.querySelector('input[id^="seo-"]');
  assert.ok(firstInput, `${slug} missing input control`);
  firstInput.value = String((parseFloat(firstInput.value) || 1) * 2);
  firstInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  const mainTextAfter = doc.getElementById('seo-main').textContent.trim();
  assert.notStrictEqual(mainTextAfter, '--', `${slug} input recomputation failed`);

  dom.window.close();
}
console.log(`✓ Verified all ${seoSlugs.length} SEO landing pages, JSON-LD schemas, sitemap, and interactive widgets`);

// 2. Farm Manager Debt & Vaddi + Land Passbook Tabs
const fmDom = new JSDOM('<!doctype html><html><body><div id="fm-root"></div></body></html>', {
  url: 'https://agrocalcc.pages.dev/',
  runScripts: 'outside-only'
});
const { window: win } = fmDom;
const doc = win.document;
win.escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
win.AgroLegacy = { getLang: () => 'en', showToast: () => {} };
win.openTool = () => {};
win.eval(fs.readFileSync(path.join(webRoot, 'js', 'farm-manager.js'), 'utf8'));

const rootEl = doc.getElementById('fm-root');
win.AgroFarmManager.renderFarmManagerView(rootEl);

// Switch to Debt & Vaddi tab
rootEl.querySelector('[data-fm-tab="debt"]').click();
assert.ok(doc.getElementById('db-lender'), 'Debt tab must render #db-lender');

const thirtyDaysAgoDt = new Date(Date.now() - 30 * 86400000);
const thirtyDaysAgo = `${thirtyDaysAgoDt.getFullYear()}-${String(thirtyDaysAgoDt.getMonth() + 1).padStart(2, '0')}-${String(thirtyDaysAgoDt.getDate()).padStart(2, '0')}`;
doc.getElementById('db-lender').value = 'Village Sahukar Test';
doc.getElementById('db-prin').value = '50000';
doc.getElementById('db-date').value = thirtyDaysAgo;
doc.getElementById('db-mode').value = 'vaddi';
doc.getElementById('db-rate').value = '2';
doc.getElementById('db-paid').value = '0';
doc.getElementById('btn-db-add').click();

assert.ok(rootEl.textContent.includes('Village Sahukar Test'), 'Added debt record must appear');
assert.ok(rootEl.textContent.includes('24.0% APR'), '₹2/month vaddi must display 24.0% APR');
assert.ok(rootEl.textContent.includes('₹51,000'), '50,000 + 30 days @ 2% should total ₹51,000');

rootEl.querySelector('[data-repay-debt]').click();
assert.ok(rootEl.textContent.includes('₹50,000'), 'Repaying ₹1k should reduce net debt due back to ₹50,000');

rootEl.querySelector('[data-del-debt]').click();
assert.ok(!rootEl.textContent.includes('Village Sahukar Test'), 'Deleted debt record must be removed');
console.log('✓ Farm Manager Debt & Vaddi ledger verified (add, APR, accrue, repay, delete)');

// Switch to Land Passbook tab
rootEl.querySelector('[data-fm-tab="passbook"]').click();
assert.ok(doc.getElementById('pb-survey'), 'Passbook tab must render #pb-survey');

doc.getElementById('pb-num').value = 'T09120040123';
doc.getElementById('pb-survey').value = '142/A/2';
doc.getElementById('pb-village').value = 'Suryapet';
doc.getElementById('pb-acres').value = '2';
doc.getElementById('pb-guntas').value = '20';
doc.getElementById('btn-pb-add').click();

assert.ok(rootEl.textContent.includes('T09120040123'), 'Passbook number must render');
assert.ok(rootEl.textContent.includes('142/A/2'), 'Survey number must render');
assert.ok(rootEl.textContent.includes('2.50 Ac'), '2 Acres 20 Guntas must sum to 2.50 Ac');
assert.ok(rootEl.textContent.includes('100.0 Gn'), '2.50 Acres must equal 100.0 Gn');
assert.ok(rootEl.textContent.includes('12,100'), '2.50 Acres must equal 12,100 Gajalu');

rootEl.querySelector('[data-del-pb]').click();
assert.ok(!rootEl.textContent.includes('142/A/2'), 'Deleted passbook record must be removed');
console.log('✓ Farm Manager Land Passbook verified (add, Ac/Gn/Gajam summary, delete)');

fmDom.window.close();

// 3. Bundle all 9 Cloudflare Pages Functions with esbuild
const cfFunctions = [
  'functions/api/rates.ts',
  'functions/api/weather.ts',
  'functions/api/mandi.ts',
  'functions/api/disease-guide.ts',
  'functions/api/feedback.ts',
  'functions/api/farm.ts',
  'functions/api/admin/[[path]].ts',
  'functions/api/bullion/latest.ts',
  'functions/api/bullion/history.ts'
];

for (const rel of cfFunctions) {
  const res = esbuild.buildSync({
    entryPoints: [path.join(rootDir, rel)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral'
  });
  assert.strictEqual(res.errors.length, 0, `${rel} failed esbuild check`);
  assert.ok(res.outputFiles[0].text.length > 50, `${rel} produced empty output`);
}
console.log(`✓ Bundled all ${cfFunctions.length} Cloudflare Pages Functions with zero errors`);

// 4. Ask AgroCalc Natural-Language Assistant & Centralized Registry Verification
const askHtml = fs.readFileSync(path.join(webRoot, 'index.html'), 'utf8');
const askDom = new JSDOM(askHtml, { url: 'https://agrocalcc.pages.dev/', runScripts: 'outside-only' });
const aw = askDom.window;
aw.scrollTo = () => {};
aw.open = () => null;
aw.alert = () => {};
aw.confirm = () => true;
aw.matchMedia = () => ({ matches: false, addEventListener: () => {} });
aw.Notification = { permission: 'default', requestPermission: () => Promise.resolve('denied') };
aw.fetch = () => Promise.reject(new Error('offline-test'));

for (const f of ['js/rates.config.js', 'js/calculator-registry.js', 'js/icons.js', 'app.js', 'js/core.js', 'js/exports.js', 'js/agri-tools.js', 'js/extra-tools.js', 'js/price-compare.js', 'js/live-agri.js', 'js/farm-manager.js', 'js/disease-schemes.js', 'js/admin-panel.js', 'js/platform.js', 'js/calc-shell.js']) {
  aw.eval(fs.readFileSync(path.join(webRoot, f), 'utf8'));
}
aw.document.dispatchEvent(new aw.Event('DOMContentLoaded'));

const specs = aw.AGRO_CALCULATOR_REGISTRY.listAllSpecs();
assert.ok(Object.keys(specs).length >= 35, 'Registry must index formula specs across core & extra calculators');
assert.strictEqual(aw.AGRO_CALCULATOR_REGISTRY.computeVaddi(50000, 2, 8, 0).total, 58000);
assert.strictEqual(aw.AGRO_CALCULATOR_REGISTRY.computeDharani(1, 'acre').guntas, 40);
assert.strictEqual(Math.round(aw.AGRO_CALCULATOR_REGISTRY.computeLoanEmi(200000, 12, 3).emi), 6643);

const q1 = aw.AgroShell.parseAskQuery('50000 ki 2 rupees vaddi 8 months');
assert.strictEqual(q1.toolId, 'tool-vaddi');
assert.strictEqual(q1.result.total, 58000);
assert.ok(aw.document.getElementById('ask-assistant-reply').textContent.includes('58,000'));

const q2 = aw.AgroShell.parseAskQuery('1 acre lo enni guntalu');
assert.strictEqual(q2.toolId, 'tool-dharani');
assert.strictEqual(q2.result.guntas, 40);

const q3 = aw.AgroShell.parseAskQuery('25 bags 40 kg paddy total');
assert.strictEqual(q3.toolId, 'tool-paddy');
assert.strictEqual(q3.result.quintals, 10);

const q4 = aw.AgroShell.parseAskQuery('2 lakhs loan 12 percent 3 years EMI');
assert.strictEqual(q4.toolId, 'tool-loan');
assert.strictEqual(Math.round(q4.result.emi), 6643);

// New P0/P1 tools in extra-tools registry
const extrasById = Object.fromEntries(aw.AgroExtraTools.CALCULATORS.map((c) => [c.id, c]));
assert.ok(extrasById['tool-pmfby-insurance'], 'Missing PMFBY crop insurance calculator');
assert.strictEqual(extrasById['tool-pmfby-insurance'].calculate({ acres: 2, sumPerAcre: 50000, seasonCap: '2', actuarial: 8, shortfallPct: 50 }).heroValue, '₹2,000');
assert.ok(extrasById['tool-cgpa-marks'], 'Missing CGPA/Marks calculator');
assert.strictEqual(extrasById['tool-cgpa-marks'].calculate({ mode: 'jntu', cgpa: 8.5, obt: 0, max: 100 }).heroValue, '80.00%');
assert.ok(extrasById['tool-ev-vs-petrol'], 'Missing EV vs Petrol calculator');

askDom.window.close();
console.log('✓ Ask AgroCalc EN/TE/Tanglish NLP, Registry specs, PMFBY, CGPA & EV calculators verified');

// 5. Privacy-Safe Telemetry Loader (inert when empty, injects when configured)
const telDomEmpty = new JSDOM('<!doctype html><html><head><meta name="agro-ga-id" content=""><meta name="agro-clarity-id" content=""></head><body></body></html>', { url: 'https://agrocalcc.pages.dev/', runScripts: 'outside-only' });
telDomEmpty.window.requestIdleCallback = (fn) => fn();
telDomEmpty.window.eval(fs.readFileSync(path.join(webRoot, 'js', 'telemetry.js'), 'utf8'));
telDomEmpty.window.AgroTelemetry.boot();
assert.strictEqual(telDomEmpty.window.document.querySelectorAll('script').length, 0, 'Telemetry must not inject scripts when IDs are empty');
telDomEmpty.window.close();

const telDomConfigured = new JSDOM('<!doctype html><html><head><meta name="agro-ga-id" content="G-TEST12345"><meta name="agro-clarity-id" content="abc123def"></head><body></body></html>', { url: 'https://agrocalcc.pages.dev/', runScripts: 'outside-only' });
telDomConfigured.window.requestIdleCallback = (fn) => fn();
telDomConfigured.window.eval(fs.readFileSync(path.join(webRoot, 'js', 'telemetry.js'), 'utf8'));
telDomConfigured.window.AgroTelemetry.boot();
const injectedSrcs = Array.from(telDomConfigured.window.document.querySelectorAll('script')).map((s) => s.src);
assert.ok(injectedSrcs.some((s) => s.includes('googletagmanager.com/gtag/js?id=G-TEST12345')), 'Telemetry must load GA4 when ID configured');
assert.ok(injectedSrcs.some((s) => s.includes('clarity.ms/tag/abc123def')), 'Telemetry must load Clarity when ID configured');
telDomConfigured.window.close();
console.log('✓ Deferred GA4 & Microsoft Clarity telemetry loader verified');
