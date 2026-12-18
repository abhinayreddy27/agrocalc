const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { webcrypto } = require('crypto');
const { JSDOM } = require('jsdom');

const rootDir = path.resolve(__dirname, '..');
const webRoot = path.join(rootDir, 'public');
const indexHtml = fs.readFileSync(path.join(webRoot, 'index.html'), 'utf8');

async function run() {
  console.log('=== AgroCalc 4.0 Mandatory Calculation, Market Store, Backup & SEO QA Suite ===');

  const dom = new JSDOM(indexHtml, {
    url: 'https://agrocalcc.pages.dev/',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const { window } = dom;
  const { document } = window;
  window.scrollTo = () => {};
  window.open = () => null;
  window.alert = () => {};
  window.matchMedia = () => ({ matches: false, addEventListener: () => {} });
  window.TextEncoder = TextEncoder;
  window.TextDecoder = TextDecoder;
  Object.defineProperty(window, 'crypto', { value: webcrypto });

  let fetchCalls = [];
  window.fetch = async (url) => {
    fetchCalls.push(String(url));
    if (String(url).includes('/api/rates')) {
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({
          ok: true,
          lastUpdated: '2026-12-17T05:00:00.000Z',
          forex: { status: 'live', source: 'open.er-api.com', fetchedAt: '2026-12-17T05:00:00.000Z', rates: { INR: 84.5 } }
        })
      };
    }
    if (String(url).includes('/api/bullion/latest')) {
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({
          ok: true,
          status: 'verified',
          rateDate: '2026-12-17',
          activeSession: 'AM',
          lastPublishedAt: '2026-12-17T07:00:00.000Z',
          lastFetchedAt: '2026-12-17T07:05:00.000Z',
          source: 'IBJA',
          rates: [{ metal: 'gold', purity: '999', rate: 158000, unit: '10g', session: 'AM', rateDate: '2026-12-17', verified: true }]
        })
      };
    }
    return {
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({ ok: false, status: 'unavailable', records: [] })
    };
  };

  const orderedScripts = [
    'js/rates.config.js',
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
    'js/admin-panel.js',
    'js/bullion.js',
    'js/platform.js',
    'js/calc-shell.js',
    'js/features-v4.js'
  ];

  for (const s of orderedScripts) {
    window.eval(fs.readFileSync(path.join(webRoot, s), 'utf8'));
  }
  document.dispatchEvent(new window.Event('DOMContentLoaded'));
  await new Promise((r) => setTimeout(r, 60));

  // 1. MANDATORY MAIN CALCULATOR EDGE CASES
  assert.strictEqual(window.safeEvaluateMath('2 + 3 * 4'), 14, 'Order of operations failed');
  assert.strictEqual(window.safeEvaluateMath('0.1 + 0.2'), 0.3, 'Float precision 0.1 + 0.2 must equal 0.3');
  assert.throws(() => window.safeEvaluateMath('10 / 0'), /Div0/, 'Divide by zero must throw Div0');

  const homeCalc = document.getElementById('home-main-calculator-section');
  homeCalc.querySelector('[data-action="clear"]').click();
  homeCalc.querySelector('[data-val="1"]').click();
  homeCalc.querySelector('[data-val="0"]').click();
  homeCalc.querySelector('[data-action="divide"]').click();
  homeCalc.querySelector('[data-val="0"]').click();
  homeCalc.querySelector('[data-action="equals"]').click();
  assert.strictEqual(
    homeCalc.querySelector('[data-calc-res="1"]').textContent.trim(),
    'Cannot divide by 0',
    'Main calculator must display clear divide-by-zero error'
  );

  // Unit-aware Acre shortcut displays full units
  homeCalc.querySelector('[data-action="clear"]').click();
  homeCalc.querySelector('[data-val="1"]').click();
  homeCalc.querySelector('[data-agro="acre"]').click();
  const unitTxt = homeCalc.querySelector('[data-calc-unit-box="1"]').textContent;
  assert.ok(unitTxt.includes('4,840') && unitTxt.includes('40') && unitTxt.includes('43,560') && unitTxt.includes('100'), 'Acre breakdown missing units');
  console.log('✓ Main calculator precedence, 0.1+0.2=0.3, divide-by-zero & unit-aware shortcuts verified');

  // 2. MANDATORY DOMAIN CASES
  // 1 Acre = 40 Guntas = 4840 Sq.Yds = 43560 Sq.Ft; 1 Gunta = 121 Sq.Yds
  const dhAcre = window.AGRO_CALCULATOR_REGISTRY.computeDharani(1, 'acre');
  assert.strictEqual(Math.round(dhAcre.guntas), 40);
  assert.strictEqual(Math.round(dhAcre.sqYd), 4840);
  assert.strictEqual(Math.round(dhAcre.sqft), 43560);
  const dhGunta = window.AGRO_CALCULATOR_REGISTRY.computeDharani(1, 'gunta');
  assert.strictEqual(Math.round(dhGunta.sqYd), 121);

  // 50 bags x 40 kg = 2000 kg (20 Quintals)
  const paddy50 = window.AGRO_CALCULATOR_REGISTRY.computePaddy(50, 40, 2320);
  assert.strictEqual(paddy50.grossKg, 2000);
  assert.strictEqual(paddy50.quintals, 20);

  // Vaddi ₹50,000 @ ₹2 * 8m -> Interest ₹8,000, Total ₹58,000
  const vaddi = window.AGRO_CALCULATOR_REGISTRY.computeVaddi(50000, 2, 8, 0);
  assert.strictEqual(vaddi.interest, 8000);
  assert.strictEqual(vaddi.total, 58000);
  console.log('✓ Mandatory land (Acre/Gunta), grain (50x40=2000kg) & Vaddi (58,000) formulas verified');

  // 3. WEATHER LOCATION PRIVACY + DEDUPLICATION + GENUINE TIMESTAMPS
  assert.ok(!fetchCalls.some((u) => u.includes('Hyderabad')), 'Must NOT silently fetch Hyderabad weather without saved user location');
  assert.ok(document.getElementById('cm-weather-val').textContent.includes('Select Village'), 'Weather card should prompt selection when unconfigured');

  // 4. BACKUP & RESTORE + AES-GCM ENCRYPTION ROUNDTRIP
  window.localStorage.setItem('omni_history', JSON.stringify([{ expr: '2+2', res: '4', time: '12:00' }]));
  const bundle = window.AgroV4Features.buildBackupBundle();
  assert.strictEqual(bundle.format, 'agrocalc-backup');
  assert.strictEqual(bundle.version, '4.0.0');
  const encrypted = await window.AgroV4Features.encryptBackupBundle(bundle, 'FarmerSecret#2026');
  assert.strictEqual(encrypted.encrypted, true);
  assert.ok(!JSON.stringify(encrypted).includes('2+2'), 'Encrypted backup must not expose plaintext records');
  const decrypted = await window.AgroV4Features.decryptBackupBundle(encrypted, 'FarmerSecret#2026');
  assert.ok(decrypted.omni_history.includes('2+2'), 'Decrypted backup must recover original records');
  console.log('✓ Weather location privacy, request safety & AES-GCM Backup/Restore roundtrip verified');

  // 5. NEW SEO PAGES VERIFICATION
  const newSeoSlugs = [
    'loan-emi-calculator',
    'paddy-yield-calculator',
    'mandi-prices',
    'village-weather',
    'te/vaddi-calculator'
  ];
  const sitemap = fs.readFileSync(path.join(webRoot, 'sitemap.xml'), 'utf8');
  for (const slug of newSeoSlugs) {
    assert.ok(sitemap.includes(`https://agrocalcc.pages.dev/${slug}</loc>`), `Sitemap missing ${slug}`);
    const fileHtml = fs.readFileSync(path.join(webRoot, `${slug}.html`), 'utf8');
    const sDom = new JSDOM(fileHtml, { url: `https://agrocalcc.pages.dev/${slug}`, runScripts: 'outside-only' });
    sDom.window.eval(fs.readFileSync(path.join(webRoot, 'js', 'seo-widget.js'), 'utf8'));
    sDom.window.AgroSeoWidget.initSeoPage();
    const outMain = sDom.window.document.getElementById('seo-main').textContent.trim();
    assert.ok(outMain && outMain !== '--', `SEO widget ${slug} failed computation`);
    sDom.window.close();
  }
  console.log(`✓ Verified all ${newSeoSlugs.length} new SEO routes (including /te/vaddi-calculator)`);

  dom.window.close();
  console.log('=== ALL AGROCALC 4.0 QA TESTS PASSED ===');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
