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

    // Clear keys for unconfigured tests
    delete process.env.NETLIFY_DB_URL;
    delete process.env.DATABASE_URL;
    delete process.env.DATA_GOV_API_KEY;
    delete process.env.GOLDAPI_KEY;
    delete process.env.GEMINI_API_KEY;
    process.env.AGRO_ADMIN_PASSWORD = 'TestStrongPassword!2026';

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

    const okLogin = await adminFn(new Request('https://agrocalcc.netlify.app/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'TestStrongPassword!2026' })
    }));
    assert.strictEqual(okLogin.status, 200, 'Valid admin login must return 200');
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
    const tgRes = await mandiFn(new Request('https://agrocalcc.netlify.app/api/mandi?state=Telangana'));
    const tgJson = await tgRes.json();
    global.fetch = origFetchMandi;
    assert.strictEqual(tgJson.ok, true);
    assert.strictEqual(tgJson.records.length, 2);
    assert.strictEqual(tgJson.records[1].market, 'Bhainsa', 'Rowspan market name must carry forward');
    assert.strictEqual(tgJson.records[1].modalPrice, 3039);
    console.log('✓ Mandi endpoint returns explicit unconfigured state for non-TG states & parses Telangana tgmarketing with rowspan');

    // 3. Rates unconfigured bullion state (mock global.fetch offline/error)
    const origFetch = global.fetch;
    global.fetch = () => Promise.reject(new Error('network disabled in test'));
    const ratesRes = await ratesFn(new Request('https://agrocalcc.netlify.app/api/rates'));
    const ratesJson = await ratesRes.json();
    assert.strictEqual(ratesJson.forex.status, 'error');
    assert.strictEqual(ratesJson.bullion.status, 'unconfigured');
    global.fetch = origFetch;
    console.log('✓ Rates endpoint reports forex failure & bullion unconfigured honestly');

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
