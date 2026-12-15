'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { startLocal } = require('../scripts/local-server');

async function checkLocalPreview() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'agrocalc-local-check-'));
  const adminPassword = randomBytes(24).toString('hex');
  const editorPassword = randomBytes(24).toString('hex');
  const filename = path.join(dir, 'test.sqlite');
  const assets = path.join(dir, 'assets');
  await fs.mkdir(assets);
  await fs.writeFile(path.join(assets, 'index.html'), '<!doctype html><title>Static fixture</title>');
  const env = { AGRO_LOCAL_ADMIN_PASSWORD: adminPassword, AGRO_LOCAL_EDITOR_PASSWORD: editorPassword };
  const network = global.fetch;
  let clock = Date.now();
  let preview;

  const start = (config) => startLocal({ port: 0, filename, assets, env: config, now: () => clock });
  function send(route, { method = 'GET', body, cookie, injectedOrigin } = {}) {
    const headers = {};
    if (method !== 'GET') headers.Origin = injectedOrigin ?? preview.origin;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    return network(preview.origin + route, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  }
  const status = async (route, expected, options) => {
    const response = await send(route, options);
    assert.equal(response.status, expected, route);
    return response;
  };
  async function login(username, password) {
    const response = await status('/api/admin/login', 200, { method: 'POST', body: { username, password } });
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly; Secure; SameSite=Strict/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return cookie.split(';')[0];
  }

  try {
    preview = await start({});
    assert.match((await status('/', 200)).headers.get('x-robots-tag'), /noindex/);
    await status('/.env.local', 404);
    await status('/api/weather?lat=91&lon=78', 400);
    await status('/api/weather?q=Suryapet', 503);
    await status('/api/bullion/latest', 503);
    await status('/api/admin/login', 503, { method: 'POST', body: { username: 'admin', password: adminPassword } });
    await preview.close();

    preview = await start(env);
    await status('/api/admin/health', 403);
    await status('/api/farm?profileId=fixture', 401);
    await status('/api/admin/login', 403, { method: 'POST', body: {}, injectedOrigin: 'https://example.invalid' });
    for (let attempt = 0; attempt < 5; attempt++) {
      await status('/api/admin/login', 401, { method: 'POST', body: { username: 'admin', password: 'wrong' } });
    }
    const limited = await status('/api/admin/login', 429, { method: 'POST', body: { username: 'admin', password: adminPassword } });
    assert.equal(limited.headers.get('retry-after'), '60');
    clock += 60_001;

    const admin = await login('admin', adminPassword);
    const editor = await login('editor', editorPassword);
    const healthy = await status('/api/admin/health', 200, { cookie: admin });
    const health = await healthy.json();
    assert.equal(health.environment['Local SQLite'], true);
    assert.ok(health.audit.some(entry => entry.actor === 'admin' && entry.action === 'Signed in'));
    assert.deepEqual((await (await status('/api/admin/health', 200, { cookie: editor })).json()).audit, []);
    await status('/api/admin/features', 403, { method: 'POST', cookie: editor, body: { feature: 'weather', enabled: false } });
    await status('/api/admin/features', 200, { method: 'POST', cookie: admin, body: { feature: 'weather', enabled: false } });
    assert.equal((await (await status('/api/admin/health', 200, { cookie: admin })).json()).features.weatherEnabled, false);
    await status('/api/admin/features', 200, { method: 'POST', cookie: admin, body: { feature: 'weather', enabled: true } });
    await status('/api/admin/bullion/sync', 503, { cookie: admin, method: 'POST' });
    await status('/api/admin/content', 403, { cookie: editor, method: 'POST', body: {} });
    await status('/api/admin/content', 201, { cookie: admin, method: 'POST', body: { itemType: 'calculator', title: 'Fixture', payload: { note: 1 } } });
    assert.equal((await (await status('/api/admin/content', 200, { cookie: admin })).json()).items[0].enabled, false);
    await status('/api/feedback', 201, { method: 'POST', body: { name: 'Fixture', message: 'Validate local storage' } });
    await status('/api/feedback', 403);
    const [feedback] = (await (await status('/api/feedback', 200, { cookie: editor })).json()).items;
    assert.equal(feedback.status, 'new');
    await status('/api/feedback', 403, { method: 'PATCH', body: { id: feedback.id, status: 'resolved' } });
    await status('/api/feedback', 200, { method: 'PATCH', cookie: editor, body: { id: feedback.id, status: 'resolved' } });
    assert.equal((await (await status('/api/feedback', 200, { cookie: admin })).json()).items[0].status, 'resolved');

    const article = { title: 'Fixture bulletin', content: 'Local only', category: 'weather', officialUrl: 'https://example.invalid/' };
    await status('/api/admin/news', 400, { cookie: editor, method: 'POST', body: { ...article, officialUrl: 'javascript:alert(1)' } });
    await status('/api/admin/news', 201, { cookie: editor, method: 'POST', body: article });
    const [saved] = (await (await status('/api/admin/news', 200)).json()).items;
    await status('/api/admin/news?id=' + saved.id, 403, { cookie: editor, method: 'DELETE' });

    const profile = { id: 'fixture', name: 'Test farm' };
    const debts = [{ profileId: profile.id, principalPaise: 25000, title: 'Test repayment', payments: [{ paise: 5000 }] }];
    await status('/api/farm', 400, { cookie: admin, method: 'POST', body: { profile, debts: [{ profileId: 'other' }] } });
    await status('/api/farm', 200, { cookie: admin, method: 'POST', body: { profile, debts } });
    await status('/api/farm?profileId=fixture', 404, { cookie: editor });
    const snapshot = await (await status('/api/farm?profileId=fixture', 200, { cookie: admin })).json();
    assert.deepEqual(snapshot.snapshot.debts, debts);
    await status('/api/admin/logout', 200, { method: 'POST', cookie: editor });
    await status('/api/admin/health', 403, { cookie: editor });
    clock += 4 * 60 * 60 * 1000 + 1;
    await status('/api/farm?profileId=fixture', 401, { cookie: admin });
    await preview.close();

    preview = await start({ ...env, WEATHERAPI_KEY: randomBytes(24).toString('hex') });
    const freshAdmin = await login('admin', adminPassword);
    assert.equal((await (await status('/api/admin/news', 200)).json()).items[0].title, article.title);
    assert.deepEqual((await (await status('/api/farm?profileId=fixture', 200, { cookie: freshAdmin })).json()).snapshot.debts, debts);
    await status('/api/admin/news?id=' + saved.id, 200, { cookie: freshAdmin, method: 'DELETE' });
    assert.deepEqual((await (await status('/api/admin/news', 200)).json()).items, []);

    global.fetch = async (url) => {
      assert.equal(url.hostname, 'api.weatherapi.com');
      assert.equal(url.searchParams.get('lang'), 'te');
      assert.equal(url.searchParams.get('days'), '3');
      return Response.json({ location: { name: 'Suryapet' },
        current: { temp_c: 27, humidity: 78, precip_mm: 0, wind_kph: 10, condition: { text: 'మేఘావృతం' } } });
    };
    const weather = await status('/api/weather?q=Suryapet&lang=te', 200);
    const raw = await weather.text();
    assert.ok(raw.includes('మేఘావృతం'));
    assert.ok(!/key/i.test(raw));
    console.log('✓ Local server: protected sign-in, authorization, session rejection, secure cookies, throttling, SQLite restart and per-role backups, feedback, disabled feeds, and mocked Telugu weather.');
  } finally {
    global.fetch = network;
    if (preview) await preview.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true });
  }
}

checkLocalPreview().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
