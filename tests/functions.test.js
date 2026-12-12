const assert = require('assert');
const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const rootDir = path.resolve(__dirname, '..');
const fnDir = path.join(rootDir, 'netlify', 'functions');
const outDir = path.join(rootDir, '.tmp-test-fn');

async function loadFn(fileName) {
  const entry = path.join(fnDir, fileName);
  const outfile = path.join(outDir, fileName.replace(/\.mts$/, '.cjs'));
  await esbuild.build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    logLevel: 'silent',
  });
  delete require.cache[require.resolve(outfile)];
  return require(outfile).default;
}

async function run() {
  fs.mkdirSync(outDir, { recursive: true });
  try {
    console.log('=== AgroCalc 2.0 Serverless Functions & Auth Tests ===');

    const cloudflareMandiFile = path.join(outDir, 'cloudflare-mandi.cjs');
    await esbuild.build({
      entryPoints: [path.join(rootDir, 'functions/api/mandi.ts')],
      outfile: cloudflareMandiFile,
      platform: 'node',
      format: 'cjs',
    });
    const { onRequestGet: cloudflareMandi } = require(cloudflareMandiFile);
    const request = new Request('https://agrocalcc.pages.dev/api/mandi?state=all&limit=invalid');
    const unavailable = await cloudflareMandi({ request, env: {} });
    assert.strictEqual((await unavailable.json()).status, 'unconfigured');
    const previousFetch = global.fetch;
    try {
      global.fetch = async (url, options) => {
        const query = new URL(url).searchParams;
        assert.strictEqual(query.get('limit'), '150');
        assert.strictEqual(query.has('filters[state]'), false);
        assert.ok(options.signal instanceof AbortSignal);
        return Response.json({ records: [{ market: 'Test Market', arrival_date: '11-12-2026', modal_price: 2400 }] });
      };
      const available = await cloudflareMandi({ request, env: { DATA_GOV_API_KEY: 'fixture' } });
      assert.strictEqual((await available.json()).records[0].modalPrice, 2400);
      global.fetch = async () => { throw new Error('upstream diagnostic'); };
      const failed = await cloudflareMandi({ request, env: { DATA_GOV_API_KEY: 'fixture' } });
      assert.strictEqual(failed.status, 502);
      assert.doesNotMatch(await failed.text(), /upstream diagnostic/);
    } finally {
      global.fetch = previousFetch;
    }
    console.log('✓ Cloudflare Mandi handles missing credentials, all-state queries, invalid limits and upstream failures');

    // Clear keys for unconfigured tests
    delete process.env.NETLIFY_DB_URL;
    delete process.env.DATABASE_URL;
    delete process.env.DATA_GOV_API_KEY;
    delete process.env.GOLDAPI_KEY;
    delete process.env.GEMINI_API_KEY;
    process.env.AGRO_ADMIN_PASSWORD = 'TestStrongPassword!2026';

    for (const route of ['latest', 'history']) {
      const output = path.join(outDir, `cloudflare-bullion-${route}.cjs`);
      await esbuild.build({ entryPoints: [path.join(rootDir, `functions/api/bullion/${route}.ts`)], outfile: output, platform: 'node', format: 'cjs', bundle: true });
      const protectedFeed = require(output).onRequestGet;
      const result = await protectedFeed({ request: new Request(`https://agrocalcc.pages.dev/api/bullion/${route}`), env: {} });
      assert.strictEqual(result.status, 503);
      assert.strictEqual((await result.json()).status, 'disabled');
    }
    console.log('✓ Unapproved Cloudflare bullion feeds are unavailable by default');

    const weatherFile = path.join(outDir, 'cloudflare-weather.cjs');
    await esbuild.build({ entryPoints: [path.join(rootDir, 'functions/api/weather.ts')], outfile: weatherFile, platform: 'node', format: 'cjs' });
    const weather = require(weatherFile).onRequestGet;
    const weatherRequest = new Request('https://agrocalcc.pages.dev/api/weather?q=Suryapet');
    assert.strictEqual((await weather({ request: weatherRequest })).status, 503);
    assert.strictEqual((await weather({ request: new Request('https://agrocalcc.pages.dev/api/weather?lat=120&lon=78') })).status, 400);
    const weatherFetch = global.fetch;
    try {
      global.fetch = async (url, config) => {
        assert.strictEqual(url.hostname, 'api.weatherapi.com');
        assert.strictEqual(url.searchParams.get('days'), '3');
        assert.ok(config.signal);
        return Response.json({ location: { name: 'Suryapet' }, current: { temp_c: 0, last_updated_epoch: 1700000000 } });
      };
      const reply = await weather({ request: weatherRequest, env: { WEATHERAPI_KEY: 'fixture' } });
      const report = await reply.json();
      assert.strictEqual(report.current.tempC, 0);
      assert.strictEqual(report.current.rainMm, null);
      assert.strictEqual(report.lastUpdated, '2023-11-14T22:13:20.000Z');
      assert.strictEqual(reply.status, 200);
      const forecasts = Array.from({ length: 4 }, (_, index) => ({
        date: `2026-12-1${index}`,
        day: { mintemp_c: 19, maxtemp_c: 29, totalprecip_mm: 5.4, daily_chance_of_rain: 80, maxwind_kph: 27, condition: { text: 'వర్షం' } }
      }));
      const named = new Request('https://agrocalcc.pages.dev/api/weather?q=Kodad%2C%20Suryapet&lang=te');
      const coords = new Request('https://agrocalcc.pages.dev/api/weather?lat=17.0&lon=79.7&lang=te');
      const stored = new Map();
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'caches');
      const queued = [];
      let providerCalls = 0;
      Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: {
        match: async (request) => stored.get(request.url)?.clone(),
        put: async (request, response) => { assert.ok(!request.url.includes('fixture')); stored.set(request.url, response); }
      } } });
      try {
        global.fetch = async (url) => {
          providerCalls++;
          assert.strictEqual(url.searchParams.get('lang'), 'te');
          assert.strictEqual(url.searchParams.get('q'), providerCalls === 1 ? 'Kodad, Suryapet' : '17,79.7');
          return Response.json({ location: { name: 'Kodad', region: 'Telangana' },
            current: { temp_c: 27, humidity: 84, precip_mm: 1.2, wind_kph: 12, condition: { text: 'తేలికపాటి వర్షం' } },
            forecast: { forecastday: forecasts } });
        };
        const ctx = { env: { WEATHERAPI_KEY: 'fixture' }, waitUntil: (promise) => queued.push(promise) };
        const forecast = await weather({ ...ctx, request: named });
        assert.match(forecast.headers.get('cache-control'), /s-maxage=300/);
        const data = await forecast.json();
        assert.strictEqual(data.lang, 'te');
        assert.strictEqual(data.sourceUrl, 'https://www.weatherapi.com/');
        assert.strictEqual(data.location.name, 'Kodad');
        assert.deepStrictEqual([data.current.tempC, data.current.humidityPct, data.current.rainMm, data.current.windKmh, data.current.conditionText],
          [27, 84, 1.2, 12, 'తేలికపాటి వర్షం']);
        assert.strictEqual(data.daily.length, 3);
        assert.deepStrictEqual([data.daily[0].rainMm, data.daily[0].rainProbPct, data.daily[0].windMaxKmh, data.daily[0].conditionText], [5.4, 80, 27, 'వర్షం']);
        await Promise.all(queued);
        const cacheHit = await weather({ ...ctx, request: named });
        assert.strictEqual((await cacheHit.json()).location.name, 'Kodad');
        assert.strictEqual(providerCalls, 1);
        const personal = await weather({ ...ctx, request: coords });
        assert.strictEqual(personal.headers.get('cache-control'), 'no-store');
        assert.strictEqual(providerCalls, 2);
        assert.strictEqual(stored.size, 1);
      } finally {
        if (descriptor) Object.defineProperty(globalThis, 'caches', descriptor);
        else delete globalThis.caches;
      }
      const statusCases = [
        [400, { error: { code: 1006 } }, 404, 'not_found'],
        [403, { error: { code: 2007 } }, 429, 'quota_exceeded'],
        [429, {}, 429, 'rate_limited']
      ];
      for (const [upstreamStatus, payload, status, label] of statusCases) {
        global.fetch = async () => Response.json(payload, { status: upstreamStatus, headers: { 'Retry-After': '120' } });
        const response = await weather({ request: weatherRequest, env: { WEATHERAPI_KEY: 'fixture' } });
        assert.strictEqual(response.status, status);
        assert.strictEqual((await response.json()).status, label);
        assert.strictEqual(response.headers.get('Cache-Control'), 'no-store');
        if (label === 'rate_limited') assert.strictEqual(response.headers.get('Retry-After'), '120');
      }
      global.fetch = async () => { throw Error('fixture-secret'); };
      const failure = await weather({ request: weatherRequest, env: { WEATHERAPI_KEY: 'fixture-secret' } });
      assert.strictEqual(failure.status, 502);
      assert.doesNotMatch(await failure.text(), /fixture-secret/);
    } finally {
      global.fetch = weatherFetch;
    }
    console.log('✓ Weather secret gating, measurements, village/district and GPS, Telugu forecast, caching and provider failure handling');
    const adminFn = await loadFn('admin.mts');
    const mandiFn = await loadFn('mandi.mts');
    const ratesFn = await loadFn('rates.mts');
    const diseaseFn = await loadFn('disease-guide.mts');
    const feedbackFn = await loadFn('feedback.mts');
    const farmFn = await loadFn('farm.mts');

    // 1. Admin auth enforcement
    const unauthNews = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/news', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Hack', content: 'Unauthorized test' })
    }));
    assert.strictEqual(unauthNews.status, 401, 'Unauthenticated news publish must return 401');

    const unauthHealth = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/health'));
    assert.strictEqual(unauthHealth.status, 401, 'Unauthenticated health endpoint must return 401');

    const badLogin = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong-password' })
    }));
    assert.strictEqual(badLogin.status, 401, 'Wrong admin password must return 401');

    const crossOrigin = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/logout', {
      method: 'POST', headers: { Origin: 'https://example.org' }
    }));
    assert.strictEqual(crossOrigin.status, 403, 'Cross-origin browser requests cannot mutate staff state');
    const invalidShape = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'null'
    }));
    assert.strictEqual(invalidShape.status, 401);

    const okLogin = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'TestStrongPassword!2026' })
    }));
    assert.strictEqual(okLogin.status, 200, 'Valid admin login must return 200');
    assert.strictEqual(okLogin.headers.get('cache-control'), 'no-store');
    const loginJson = await okLogin.json();
    assert.ok(loginJson.authenticated && loginJson.token, 'Login must issue token');
    const cookieHeader = okLogin.headers.get('set-cookie') || '';
    assert.ok(cookieHeader.includes('HttpOnly') && cookieHeader.includes('SameSite=Strict'), 'Session cookie must be HttpOnly + SameSite=Strict');

    const authHealth = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/health', {
      headers: { Authorization: `Bearer ${loginJson.token}` }
    }));
    assert.strictEqual(authHealth.status, 200, 'Authenticated health check must succeed');
    const healthJson = await authHealth.json();
    assert.strictEqual(healthJson.environment.AGRO_ADMIN_PASSWORD, true);
    assert.strictEqual(healthJson.environment.DATA_GOV_API_KEY, false);
    const getSession = (cookie) => adminFn(new Request('https://agrocalcc.netlify.app/api/admin/session', {
      headers: { Cookie: cookie }
    })).then((res) => res.json());
    const sessionCookie = cookieHeader.split(';')[0];
    assert.strictEqual((await getSession(sessionCookie)).authenticated, true);
    assert.strictEqual((await getSession('agro_admin_session=%GG')).authenticated, false);
    assert.strictEqual((await getSession(sessionCookie + '.extra')).authenticated, false);
    const realNow = Date.now;
    try {
      const cutoff = Date.now() + 12 * 60 * 60 * 1000 + 5000;
      Date.now = () => cutoff;
      assert.strictEqual((await getSession(sessionCookie)).authenticated, false);
    } finally {
      Date.now = realNow;
    }
    console.log('✓ Admin authentication, role session & health endpoint verified');

    // 2. Mandi unconfigured state for other states without DATA_GOV_API_KEY + Telangana tgmarketing live parser
    const mandiRes = await mandiFn(new Request('https://agrocalcc.netlify.app/api/mandi?state=Maharashtra'));
    const mandiJson = await mandiRes.json();
    assert.strictEqual(mandiJson.status, 'unconfigured');
    assert.deepStrictEqual(mandiJson.records, []);

    const origFetchMandi = global.fetch;
    global.fetch = async (u, opts) => {
      if (!opts || opts.method !== 'POST') {
        return new Response('<input id="__VIEWSTATE" value="vs"><input id="__VIEWSTATEGENERATOR" value="vsg"><input id="__EVENTVALIDATION" value="ev">', { status: 200 });
      }
      return new Response(
        '<table><tr><th>Market Name</th><th>Commodity Name</th><th>Variety Name</th><th>Arrivals(Qtls)</th><th>Maximum</th><th>Minimum</th><th>Model</th><th>Purchase By</th></tr>' +
        '<tr><td>Bhainsa</td><td>Cotton</td><td>Common</td><td>1,427.69</td><td>9,200</td><td>8,700</td><td>8,850</td><td>Private Traders</td></tr>' +
        '<tr><td>Maize</td><td>Hybrid</td><td>92</td><td>3,039</td><td>2,369</td><td>3,039</td><td>Private Traders</td></tr></table>',
        { status: 200 }
      );
    };
    const tgRequest = new Request('https://agrocalcc.netlify.app/api/mandi?state=Telangana');
    assert.strictEqual((await (await mandiFn(tgRequest)).json()).status, 'unconfigured');
    process.env.ENABLE_TELANGANA_PUBLIC_FEED = 'true';
    const tgRes = await mandiFn(tgRequest);
    delete process.env.ENABLE_TELANGANA_PUBLIC_FEED;
    const tgJson = await tgRes.json();
    global.fetch = origFetchMandi;
    assert.strictEqual(tgJson.ok, true);
    assert.strictEqual(tgJson.records.length, 2);
    assert.strictEqual(tgJson.records[1].market, 'Bhainsa', 'Rowspan market name must carry forward');
    assert.strictEqual(tgJson.records[1].modalPrice, 3039);
    console.log('✓ Mandi endpoint returns explicit unconfigured state for non-TG states & parses Telangana tgmarketing with rowspan');

    // 3. FX data stays at the provider and the legacy bullion adapter requires opt-in.
    const origFetch = global.fetch;
    let upstreamCalls = 0;
    global.fetch = () => { upstreamCalls++; return Promise.reject(new Error('network disabled in test')); };
    process.env.GOLDAPI_KEY = 'test-only';
    delete process.env.ENABLE_GOLDAPI_FEED;
    try {
      const ratesRes = await ratesFn(new Request('https://agrocalcc.netlify.app/api/rates'));
      const ratesJson = await ratesRes.json();
      assert.strictEqual(ratesJson.forex.status, 'direct');
      assert.strictEqual(ratesJson.forex.rates, null);
      assert.strictEqual(ratesJson.bullion.status, 'unconfigured');
      const pagesRates = require('../functions/api/rates.ts');
      const response = await pagesRates.onRequestGet({ env: {} });
      assert.strictEqual(response.headers.get('X-Content-Type-Options'), 'nosniff');
      const pagesJson = await response.json();
      assert.strictEqual(pagesJson.forex.rates, null);
      assert.strictEqual(pagesJson.bullion.status, 'disabled');
      assert.strictEqual(upstreamCalls, 0);
    } finally {
      delete process.env.GOLDAPI_KEY;
      global.fetch = origFetch;
    }
    console.log('✓ Both rates endpoints keep FX data at the provider and default bullion to off');

    // 4. Disease Guide unconfigured & size check
    const disRes = await diseaseFn(new Request('https://agrocalcc.netlify.app/api/disease-guide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crop: 'Paddy', symptoms: 'spots' })
    }));
    const disJson = await disRes.json();
    assert.strictEqual(disJson.status, 'unconfigured');

    const bigImgRes = await diseaseFn(new Request('https://agrocalcc.netlify.app/api/disease-guide', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ crop: 'Paddy', imageBase64: 'a'.repeat(5_600_000) })
    }));
    assert.strictEqual(bigImgRes.status, 413);
    console.log('✓ Crop disease endpoint validates image size and reports missing GEMINI_API_KEY');

    // 5. Feedback validation + admin gate
    const badFb = await feedbackFn(new Request('https://agrocalcc.netlify.app/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'hi' })
    }));
    assert.strictEqual(badFb.status, 400);

    const okFb = await feedbackFn(new Request('https://agrocalcc.netlify.app/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ravi', village: 'Suryapet', message: 'Great paddy calculator!' })
    }));
    assert.strictEqual(okFb.status, 201);

    const unauthFbGet = await feedbackFn(new Request('https://agrocalcc.netlify.app/api/feedback'));
    assert.strictEqual(unauthFbGet.status, 401);

    const authFbGet = await feedbackFn(new Request('https://agrocalcc.netlify.app/api/feedback', {
      headers: { Authorization: `Bearer ${loginJson.token}` }
    }));
    assert.strictEqual(authFbGet.status, 200);
    console.log('✓ Feedback input validation and admin GET authorization verified');

    // 6. Farm DB offline fallback
    const farmRes = await farmFn(new Request('https://agrocalcc.netlify.app/api/farm?profileId=farmer-default'));
    const farmJson = await farmRes.json();
    assert.strictEqual(farmJson.dbConnected, false);
    console.log('✓ Farm sync endpoint degrades gracefully when DB is not attached');

    console.log('=== All Serverless Function & Security Tests Passed ===');
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
