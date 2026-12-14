const assert = require('assert');
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const { JSDOM } = require('jsdom');
const { parseIbjaRetail, createIbjaRetailReader } = require('../scripts/ibja-retail');

const rootDir = path.resolve(__dirname, '..');
const fnDir = path.join(rootDir, 'netlify', 'functions');
const outDir = path.join(rootDir, '.tmp-test-bullion');

async function bundleMod(relPath, outName) {
  const outfile = path.join(outDir, outName);
  await esbuild.build({
    entryPoints: [path.join(fnDir, relPath)],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    logLevel: 'silent',
  });
  delete require.cache[require.resolve(outfile)];
  return require(outfile);
}

async function run() {
  fs.mkdirSync(outDir, { recursive: true });
  try {
    console.log('=== AgroCalc Gold & Silver (IBJA) Module Tests ===');
    const retailMarkup = `<!-- <span id="lblDate">01/01/2000</span> -->
      <span id="lblHeaderTextForTimeUnit">Retail Gold (AM)</span><span id="lblDate">14/12/2026</span>
      <span id="lblFineGold999">₹ 12,000</span><span id="lblSellingPriceFor22KT">₹ 11,500</span>
      <span id="PriceFor20KT">₹ 10,000</span><span id="lblBuyingPriceFor22KT">₹ 9,500</span>
      <span id="PriceFor14KT">₹ 7,500</span><small>Rates per gram</small>`;
    const retail = parseIbjaRetail(retailMarkup, '2026-12-14');
    assert.deepStrictEqual(retail.prices[1], { karat: 22, rupeesPerGram: 11500 });
    assert.strictEqual(retail.unit, 'INR/g');
    assert.throws(() => parseIbjaRetail(retailMarkup, '2026-12-13'));
    assert.throws(() => parseIbjaRetail(retailMarkup.replace('Rates per gram', 'Rates per kilogram'), '2026-12-14'));
    let retailCalls = 0;
    let clock = Date.parse('2026-12-14T10:00:00+05:30');
    const read = createIbjaRetailReader({ now: () => clock, fetchPage: async () => {
      retailCalls++;
      return retailCalls === 1 ? new Response(retailMarkup) : new Response(null, { status: 503 });
    } });
    const reads = await Promise.all([read(), read(), read()]);
    assert.strictEqual(retailCalls, 1);
    assert.ok(reads.every((quote) => quote.rateDate === '2026-12-14'));
    clock += 86400000;
    assert.strictEqual((await read()).cached, true);
    assert.strictEqual((await read()).rateDate, '2026-12-14');
    assert.strictEqual(retailCalls, 2);
    console.log('✓ Local retail parsing, source units, daily deduplication, and dated outage fallback verified');

    delete process.env.NETLIFY_DB_URL;
    delete process.env.DATABASE_URL;
    delete process.env.IBJA_API_URL;
    delete process.env.IBJA_API_KEY;
    process.env.AGRO_ADMIN_PASSWORD = 'IbjaAdminStrong!2026';
    process.env.AGRO_EDITOR_PASSWORD = 'IbjaEditorStrong!2026';

    const ibjaLib = await bundleMod('_lib/ibja.mts', 'ibja-lib.cjs');
    const bullionFn = (await bundleMod('bullion.mts', 'bullion.cjs')).default;
    const bullionAdminFn = (await bundleMod('bullion-admin.mts', 'bullion-admin.cjs')).default;
    const adminFn = (await bundleMod('admin.mts', 'admin.cjs')).default;

    // 1. Verify SQL migration enforces uniqueness (no duplicate entries) & required columns
    const sql = fs.readFileSync(path.join(rootDir, 'netlify/database/migrations/20261125170000_bullion_rates.sql'), 'utf8');
    ['metal', 'purity', 'rate', 'unit', 'session', 'rate_date', 'published_at', 'fetched_at', 'source', 'verified'].forEach((col) => {
      assert.ok(sql.includes(col), `bullion_rates SQL missing column ${col}`);
    });
    assert.ok(sql.includes('UNIQUE (metal, purity, session, rate_date)'), 'Missing unique deduplication constraint');

    // 2. Verify IBJA normalizer parses AM/PM purities, deduplicates, and never invents missing fields
    const sampleIbja = {
      status: 'success',
      date: '2026-11-25',
      rates: {
        gold_999: { am_price: 158226, pm_price: 159578, unit: '10 Gms' },
        gold_995: { am_price: 157592, pm_price: 158939, unit: '10 Gms' },
        gold_916: { am_price: 144935, pm_price: 146173, unit: '10 Gms' },
        gold_750: { am_price: 118670, pm_price: 119684, unit: '10 Gms' },
        gold_585: { am_price: 92562, pm_price: null, unit: '10 Gms' }, // PM omitted -> must NOT be invented
        silver_999: { am_price: 240382, pm_price: 243892, unit: '1 Kg' }
      }
    };
    const normalized = ibjaLib.normalizeIbjaPayload(sampleIbja);
    assert.strictEqual(normalized.length, 11, 'Expected 11 non-null rows (585 PM omitted, never invented)');
    assert.ok(normalized.every((r) => r.verified === true && r.rateDate === '2026-11-25'));

    // Duplicate array entries deduplication test
    const dupArrayPayload = [
      { date: '25-11-2026', session: 'AM', gold_999: 158226, silver_999: 240382 },
      { date: '25-11-2026', session: 'AM', gold_999: 158226, silver_999: 240382 }
    ];
    const deduped = ibjaLib.normalizeIbjaPayload(dupArrayPayload);
    assert.strictEqual(deduped.length, 2, 'Duplicate rows in same session/date must be deduplicated');
    console.log('✓ IBJA payload normalizer, deduplication, and no-interpolation verified');

    // 3. Timezone & Weekend / Holiday handling (Asia/Kolkata)
    // 2026-11-28 is Saturday in IST
    const satInfo = ibjaLib.getKolkataNow(new Date('2026-11-28T08:00:00Z'));
    assert.strictEqual(satInfo.isWeekend, true);
    assert.strictEqual(satInfo.isMarketClosed, true);

    process.env.IBJA_HOLIDAYS = `2026-11-25,${ibjaLib.getKolkataNow().dateStr}`;
    const holInfo = ibjaLib.getKolkataNow(new Date('2026-11-25T08:00:00Z'));
    assert.strictEqual(holInfo.isHoliday, true);
    assert.strictEqual(holInfo.isMarketClosed, true);

    // Sync on holiday with empty IBJA response preserves last verified rates
    process.env.IBJA_API_URL = 'https://ibja.example.test/rates';
    process.env.IBJA_API_KEY = 'secret-test-key';
    const origFetch = global.fetch;
    global.fetch = async () => new Response(JSON.stringify({ status: 'holiday', rates: {} }), { status: 200 });
    const holSync = await ibjaLib.syncIbjaRates(null, 'manual');
    assert.strictEqual(holSync.ok, true);
    assert.strictEqual(holSync.status, 'holiday_preserved');

    // Upstream API error preserves last verified rates
    global.fetch = async () => new Response('Server Error', { status: 503 });
    const errSync = await ibjaLib.syncIbjaRates(null, 'manual');
    assert.strictEqual(errSync.ok, false);
    assert.strictEqual(errSync.status, 'upstream_error');
    global.fetch = origFetch;
    delete process.env.IBJA_API_URL;
    delete process.env.IBJA_API_KEY;
    delete process.env.IBJA_HOLIDAYS;
    console.log('✓ Asia/Kolkata timezone, weekend/holiday preservation & API error handling verified');

    // 4. Unconfigured /api/bullion/latest never returns placeholder numbers
    const latestUnconf = await bullionFn(new Request('https://agrocalcc.netlify.app/api/bullion/latest'));
    const latestJson = await latestUnconf.json();
    assert.strictEqual(latestJson.ok, false);
    assert.deepStrictEqual(latestJson.rates, []);

    // 5. Admin bullion auth & RBAC checks
    const unauthStatus = await bullionAdminFn(new Request('https://agrocalcc.netlify.app/api/admin/bullion/status'));
    assert.strictEqual(unauthStatus.status, 401);

    const edLogin = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'IbjaEditorStrong!2026' })
    }));
    const edToken = (await edLogin.json()).token;

    const edCorrect = await bullionAdminFn(new Request('https://agrocalcc.netlify.app/api/admin/bullion/correct', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${edToken}` },
      body: JSON.stringify({ metal: 'gold', purity: '916', session: 'PM', rateDate: '2026-11-25', newRate: 146000, reason: 'Test correction' })
    }));
    assert.strictEqual(edCorrect.status, 403, 'Editor role must not perform bullion rate corrections');

    const admLogin = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'IbjaAdminStrong!2026' })
    }));
    const admToken = (await admLogin.json()).token;

    const admStatus = await bullionAdminFn(new Request('https://agrocalcc.netlify.app/api/admin/bullion/status', {
      headers: { Authorization: `Bearer ${admToken}` }
    }));
    assert.strictEqual(admStatus.status, 200);
    console.log('✓ Admin IBJA authorization & RBAC checks verified');

    // 6. Frontend /gold-silver-rates page (verified IBJA mock -> charts & jewellery calculator)
    const gsHtml = fs.readFileSync(path.join(rootDir, 'public', 'gold-silver-rates.html'), 'utf8');
    const exportsJs = fs.readFileSync(path.join(rootDir, 'public', 'js', 'exports.js'), 'utf8');
    const bullionJs = fs.readFileSync(path.join(rootDir, 'public', 'js', 'bullion.js'), 'utf8');

    const mockLatest = {
      ok: true,
      status: 'verified',
      rateDate: '2026-11-25',
      activeSession: 'PM',
      lastPublishedAt: '2026-11-25T13:00:00.000Z',
      lastFetchedAt: '2026-11-25T13:05:00.000Z',
      source: 'IBJA (India Bullion and Jewellers Association)',
      rates: [
        { metal: 'gold', purity: '999', rate: 158226, unit: '10g', session: 'AM', rateDate: '2026-11-25', verified: true, previousRate: 157000, previousDate: '2026-11-24', dailyDiff: 1226, dailyDiffPct: 0.78 },
        { metal: 'gold', purity: '999', rate: 159578, unit: '10g', session: 'PM', rateDate: '2026-11-25', verified: true, previousRate: 158000, previousDate: '2026-11-24', dailyDiff: 1578, dailyDiffPct: 1.00 },
        { metal: 'gold', purity: '995', rate: 157592, unit: '10g', session: 'AM', rateDate: '2026-11-25', verified: true },
        { metal: 'gold', purity: '995', rate: 158939, unit: '10g', session: 'PM', rateDate: '2026-11-25', verified: true },
        { metal: 'gold', purity: '916', rate: 144935, unit: '10g', session: 'AM', rateDate: '2026-11-25', verified: true },
        { metal: 'gold', purity: '916', rate: 146173, unit: '10g', session: 'PM', rateDate: '2026-11-25', verified: true },
        { metal: 'gold', purity: '750', rate: 118670, unit: '10g', session: 'AM', rateDate: '2026-11-25', verified: true },
        { metal: 'gold', purity: '750', rate: 119684, unit: '10g', session: 'PM', rateDate: '2026-11-25', verified: true },
        { metal: 'gold', purity: '585', rate: 92562, unit: '10g', session: 'AM', rateDate: '2026-11-25', verified: true },
        { metal: 'gold', purity: '585', rate: 93353, unit: '10g', session: 'PM', rateDate: '2026-11-25', verified: true },
        { metal: 'silver', purity: '999', rate: 240382, unit: '1kg', session: 'AM', rateDate: '2026-11-25', verified: true },
        { metal: 'silver', purity: '999', rate: 243892, unit: '1kg', session: 'PM', rateDate: '2026-11-25', verified: true }
      ]
    };

    const mockHistory = {
      ok: true,
      status: 'verified',
      records: [
        { rateDate: '2026-11-20', session: 'AM', rate: 144000, unit: '10g', verified: true },
        { rateDate: '2026-11-20', session: 'PM', rate: 144500, unit: '10g', verified: true },
        { rateDate: '2026-11-25', session: 'AM', rate: 144935, unit: '10g', verified: true },
        { rateDate: '2026-11-25', session: 'PM', rate: 146173, unit: '10g', verified: true }
      ]
    };

    const dom = new JSDOM(gsHtml, { url: 'https://agrocalcc.netlify.app/gold-silver-rates', runScripts: 'outside-only' });
    dom.window.fetch = async (u) => {
      if (String(u).includes('/api/bullion/latest')) {
        return { ok: true, json: async () => mockLatest };
      }
      return { ok: true, json: async () => mockHistory };
    };
    dom.window.eval(exportsJs);
    dom.window.eval(bullionJs);
    await new Promise((r) => setTimeout(r, 80));

    const { document } = dom.window;
    const rootText = document.getElementById('gold-silver-page-root').textContent;
    assert.ok(rootText.includes('Gold 999') && rootText.includes('Gold 585') && rootText.includes('Silver 999'), 'Missing purities on /gold-silver-rates');
    assert.ok(document.querySelector('#bh-chart-container svg'), 'Historical SVG chart did not render');

    // Jewellery calc check: 916 PM = 146173 / 10g, 10g, making 350/g = 3500, subtotal = 149673, +3% GST (4490.19) = 154,163.19
    assert.ok(document.getElementById('jc-output').textContent.includes('1,54,163.19'), 'IBJA Jewellery calculation mismatch');
    dom.window.close();
    console.log('✓ /gold-silver-rates page, AM/PM purities, SVG chart & jewellery calculator verified');

    // 7. Automatic Holiday / Weekend Fallback (parseIbjaWebsiteHtml + bullion.js cache/holiday UI)
    const holidayHtml = `
      <span id="lblGold999_AM"></span><span id="lblGold999_PM"></span>
      <span id="lblGold916_AM"></span><span id="lblGold916_PM"></span>
      <div id="tab-am"><table><tbody>
        <tr><td>27/11/2026</td><td>125316</td><td>124814</td><td>114789</td><td>93987</td><td>73310</td><td>153275</td></tr>
        <tr><td>26/11/2026</td><td>124900</td><td>124400</td><td>114408</td><td>93600</td><td>73000</td><td>152500</td></tr>
      </tbody></table></div>
      <div id="tab-pm"><table><tbody>
        <tr><td>27/11/2026</td><td>126299</td><td>125793</td><td>115690</td><td>94724</td><td>73885</td><td>154300</td></tr>
        <tr><td>26/11/2026</td><td>125100</td><td>124600</td><td>114600</td><td>93800</td><td>73150</td><td>152800</td></tr>
      </tbody></table></div>
    `;
    const weekendParsed = ibjaLib.parseIbjaWebsiteHtml(holidayHtml, new Date('2026-11-28T08:00:00Z'));
    assert.strictEqual(weekendParsed.rateDate, '2026-11-27');
    assert.strictEqual(weekendParsed.isWeekend, true);
    assert.strictEqual(weekendParsed.isHoliday, true);
    assert.strictEqual(weekendParsed.holidayType, 'weekend');
    assert.ok(weekendParsed.todayRows.some((r) => r.metal === 'gold' && r.purity === '999' && r.session === 'PM' && r.rate === 126299));
    assert.strictEqual(weekendParsed.prevMap['gold:999:PM'].rate, 125100);

    const weekdayHolidayParsed = ibjaLib.parseIbjaWebsiteHtml(holidayHtml, new Date('2026-11-30T09:00:00Z'));
    assert.strictEqual(weekdayHolidayParsed.isHoliday, true);
    assert.strictEqual(weekdayHolidayParsed.holidayType, 'holiday');

    const indexHtml = fs.readFileSync(path.join(rootDir, 'public', 'index.html'), 'utf8');
    const holidayPayload = {
      ok: true,
      status: 'preserved_last_verified',
      rateDate: '2026-11-27',
      kolkataDate: '2026-11-28',
      activeSession: 'PM',
      isWeekend: true,
      isHoliday: true,
      isMarketClosed: true,
      holidayType: 'weekend',
      lastPublishedAt: '2026-11-27T13:00:00.000Z',
      source: 'IBJA (India Bullion and Jewellers Association)',
      rates: [
        { metal: 'gold', purity: '999', rate: 126299, unit: '10g', session: 'PM', rateDate: '2026-11-27', verified: true, dailyDiff: 1199, dailyDiffPct: 0.96 },
        { metal: 'gold', purity: '916', rate: 115690, unit: '10g', session: 'PM', rateDate: '2026-11-27', verified: true, dailyDiff: 1090, dailyDiffPct: 0.95 },
        { metal: 'silver', purity: '999', rate: 154300, unit: '1kg', session: 'PM', rateDate: '2026-11-27', verified: true, dailyDiff: 1500, dailyDiffPct: 0.98 }
      ]
    };
    const homeDom = new JSDOM(indexHtml, { url: 'https://agrocalcc.netlify.app/', runScripts: 'outside-only' });
    homeDom.window.fetch = async () => ({ ok: true, json: async () => holidayPayload });
    homeDom.window.eval(bullionJs);
    await new Promise((r) => setTimeout(r, 80));
    const sessTxt = homeDom.window.document.getElementById('home-ibja-session').textContent;
    const dateTxt = homeDom.window.document.getElementById('home-ibja-date').textContent;
    const gTxt = homeDom.window.document.getElementById('home-gold-999').textContent;
    assert.ok(sessTxt.includes('Today Holiday') && sessTxt.includes('27 Nov'), `Expected holiday session pill, got: ${sessTxt}`);
    assert.ok(dateTxt.includes('Market Holiday') && dateTxt.includes('27 Nov 2026'), `Expected holiday subtitle, got: ${dateTxt}`);
    assert.ok(gTxt.includes('1,26,299'), `Expected preserved yesterday rate 1,26,299, got: ${gTxt}`);
    assert.ok(homeDom.window.localStorage.getItem('agrocalc_ibja_latest_cache_v1'), 'Verified IBJA payload must persist to localStorage cache');
    homeDom.window.close();
    console.log('✓ Automatic holiday/weekend detection, previous-day fallback & cache verified');

    const unavailableDom = new JSDOM(indexHtml, { url: 'https://agrocalcc.pages.dev/', runScripts: 'outside-only' });
    unavailableDom.window.fetch = async () => { throw new Error('No network'); };
    unavailableDom.window.eval(bullionJs);
    await new Promise((resolve) => setTimeout(resolve, 80));
    const unavailableWidget = unavailableDom.window.document.getElementById('homepage-bullion-section');
    assert.doesNotMatch(unavailableWidget.textContent, /last updated|verified live/i);
    assert.strictEqual(unavailableWidget.querySelector('#home-ibja-badge').textContent, 'IBJA');
    unavailableDom.window.close();
    console.log('✓ Unavailable bullion rates carry no live badge or invented timestamp');

    console.log('=== All Gold & Silver (IBJA) Tests Passed ===');
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
