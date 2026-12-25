/**
 * AgroCalc 4.0 — Comprehensive Validation & Regression Suite
 * Verifies:
 *  - All 110 calculators render cleanly in EN & TE with zero NaN/Infinity/undefined
 *  - SIP 0% / 0-year edge case fix
 *  - Telugu label & result localization across core, agri-tools, and extra-tools
 *  - Disclaimers present on finance, health, and agriculture calculators
 *  - KMS 2026-27 MSP, Bhu Bharati, and Rythu Bharosa (₹12,000/yr) reference alignment
 *  - No fabricated live data / "Today" stale labels in app.js
 *  - Security & API hardening in functions/api/*
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

function loadAppDom(lang = 'en') {
  const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: 'https://agrocalcc.pages.dev/',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const w = dom.window;
  w.setInterval = () => 0;
  w.localStorage.setItem('omni_lang', lang);
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.navigator.share = undefined;
  w.navigator.clipboard = { writeText: async () => {} };
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.alert = () => {};
  w.confirm = () => true;

  const scripts = [
    'js/db.js',
    'js/rates.config.js',
    'js/seo-routes.js',
    'js/market-store.js',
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
    'js/bullion.js',
    'js/platform.js',
    'js/calc-shell.js',
    'js/features-v4.js'
  ];

  for (const rel of scripts) {
    const code = fs.readFileSync(path.join(PUBLIC_DIR, rel), 'utf8');
    w.eval(code);
  }
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  return dom;
}

// 1. Validate all 110 calculators across EN & TE
for (const lang of ['en', 'te']) {
  const dom = loadAppDom(lang);
  const w = dom.window;
  const tools = [...new Set([
    ...[...w.document.querySelectorAll('[data-tool]')].map((el) => el.getAttribute('data-tool')).filter(Boolean),
    ...(w.AgroExtraTools?.CALCULATORS || []).map((c) => c.id),
    ...(w.AgroAgriTools?.NEW_AGRI_CARDS || []).map((c) => c.id)
  ])];
  assert(tools.length >= 110, `Expected >=110 tools, got ${tools.length}`);

  const canvas = w.document.getElementById('tool-view-content') || w.document.getElementById('tool-content');
  const badge = w.document.getElementById('active-tool-cat') || { textContent: '' };
  assert(canvas, 'Missing tool canvas');

  let badLabels = [];
  let badOutputs = [];
  let missingDisclaimers = [];

  for (const id of tools) {
    w.STATE.lang = lang;
    w.renderToolContent(id, canvas, badge);
    if (w.AgroCore?.enhanceOpenedTool) {
      w.AgroCore.enhanceOpenedTool(id, canvas);
    }

    const html = canvas.innerHTML;
    if (/\bNaN\b|\bInfinity\b|\bundefined\b/.test(html)) {
      badOutputs.push(`${id} (${lang})`);
    }

    if (lang === 'te') {
      const labels = [...canvas.querySelectorAll('label')].map((el) => el.textContent.trim()).filter(Boolean);
      const hasAnyTelugu = labels.some((txt) => /[\u0C00-\u0C7F]/.test(txt));
      if (labels.length > 0 && !hasAnyTelugu) {
        badLabels.push(id);
      }
    }

    if (/^(tool-loan|tool-gst|tool-paddy|tool-fertilizer|tool-bmi|tool-calorie|tool-sip|tool-fd|tool-income-tax)$/.test(id)) {
      if (!canvas.querySelector('.indicative-disclaimer-box')) {
        missingDisclaimers.push(`${id} (${lang})`);
      }
    }
  }

  assert.strictEqual(badOutputs.length, 0, `NaN/Infinity/undefined outputs in ${lang}: ${badOutputs.join(', ')}`);
  assert.strictEqual(badLabels.length, 0, `Untranslated Telugu labels in: ${badLabels.join(', ')}`);
  assert.strictEqual(missingDisclaimers.length, 0, `Missing disclaimers: ${missingDisclaimers.join(', ')}`);

  // Edge case: SIP at 0% return and 0/positive years must never yield NaN
  w.STATE.lang = lang;
  w.renderToolContent('tool-sip', canvas, badge);
  const sipAmt = w.document.getElementById('sp-amt');
  const sipRate = w.document.getElementById('sp-rate');
  const sipYrs = w.document.getElementById('sp-yrs');
  if (sipAmt && sipRate && sipYrs) {
    sipAmt.value = '5000';
    sipRate.value = '0';
    sipYrs.value = '10';
    w.document.getElementById('btn-run-sp')?.click();
    assert(!/\bNaN\b/.test(canvas.innerHTML), 'SIP 0% return produced NaN');
    sipYrs.value = '0';
    w.document.getElementById('btn-run-sp')?.click();
    assert(!/\bNaN\b/.test(canvas.innerHTML), 'SIP 0 year produced NaN');
  }

  dom.window.close();
}

// 2. Verify authoritative Telangana / MSP / News / API hardening facts
const ratesCfg = fs.readFileSync(path.join(PUBLIC_DIR, 'js/rates.config.js'), 'utf8');
assert(ratesCfg.includes('bhubharati.telangana.gov.in'), 'Missing Bhu Bharati portal in rates.config.js');
assert(ratesCfg.includes('2441') && ratesCfg.includes('2461'), 'Missing KMS 2026-27 Paddy MSP values');
assert(ratesCfg.includes('rythuBharosa') && ratesCfg.includes('12000'), 'Missing Rythu Bharosa 12000 config');

const appSrc = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8');
assert(!appSrc.includes('Today, 14 Nov'), 'Stale "Today, 14 Nov" label still present in app.js');
assert(!appSrc.includes("live: \"Today's Live"), 'Misleading hardcoded Today live label in app.js');
assert(appSrc.includes('12,000'), 'Missing updated ₹12,000 Rythu Bharosa figure in app.js');

const mandiFn = fs.readFileSync(path.join(ROOT, 'functions/api/mandi.ts'), 'utf8');
assert(mandiFn.includes('fetchWithRetry'), 'mandi.ts missing fetchWithRetry');
assert(mandiFn.includes('getEdgeCache') && mandiFn.includes('caches?.default'), 'mandi.ts missing edge cache fallback');

const diseaseFn = fs.readFileSync(path.join(ROOT, 'functions/api/disease-guide.ts'), 'utf8');
assert(diseaseFn.includes('checkRateLimit'), 'disease-guide.ts missing rate limit');
assert(diseaseFn.includes('Retry-After'), 'disease-guide.ts missing 429 Retry-After');

const rateLib = fs.readFileSync(path.join(ROOT, 'netlify/functions/_lib/rate-limit.mts'), 'utf8');
assert(rateLib.includes('export function checkRateLimit'), 'Missing shared rate-limit helper');

// 3. Test Cloudflare Pages WebCrypto HMAC admin login/session/health
const esbuild = require('esbuild');
const cfAdminOut = path.join(ROOT, '.tmp-cf-admin.cjs');
esbuild.buildSync({
  entryPoints: [path.join(ROOT, 'functions/api/admin/[[path]].ts')],
  outfile: cfAdminOut,
  bundle: true,
  platform: 'node',
  format: 'cjs',
  logLevel: 'silent'
});
const cfAdmin = require(cfAdminOut).onRequest;
(async () => {
  const cfEnv = { AGRO_ADMIN_PASSWORD: 'TestAdminSecret#2026', AGRO_ADMIN_JWT_SECRET: '0123456789abcdef0123456789abcdef' };
  const bad = await cfAdmin({ request: new Request('https://agrocalcc.pages.dev/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'wrong' }) }), env: cfEnv });
  assert.strictEqual(bad.status, 401);
  const ok = await cfAdmin({ request: new Request('https://agrocalcc.pages.dev/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'TestAdminSecret#2026' }) }), env: cfEnv });
  assert.strictEqual(ok.status, 200);
  const okJson = await ok.json();
  assert(okJson.authenticated && okJson.token && okJson.role === 'admin');
  const hlth = await cfAdmin({ request: new Request('https://agrocalcc.pages.dev/api/admin/health', { headers: { Authorization: `Bearer ${okJson.token}` } }), env: cfEnv });
  assert.strictEqual(hlth.status, 200);
  fs.rmSync(cfAdminOut, { force: true });
  console.log('✅ v4-validation.test.js passed (110 tools EN/TE, SIP 0% edge case, KMS 2026-27, no fake Today data, API & CF Admin HMAC hardening)');
})();
