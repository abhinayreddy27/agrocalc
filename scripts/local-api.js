'use strict';

const { createHash, randomBytes, randomUUID, timingSafeEqual } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { onRequestGet: weather } = require('../functions/api/weather.ts');
const { createIbjaRetailReader } = require('./ibja-retail');

const COOKIE = 'agro_local_staff';
const SESSION_TTL = 4 * 60 * 60 * 1000;
const object = (value) => value && typeof value === 'object' && !Array.isArray(value);
const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const digest = (value) => createHash('sha256').update(value).digest();
const deny = (status, error) => Response.json({ ok: false, error }, { status });

function httpUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

async function readBody(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return { failure: deny(415, 'Send an application/json object.') };
  }
  const reader = request.body?.getReader();
  if (!reader) return { failure: deny(400, 'A JSON object is required.') };
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 512 * 1024) {
        reader.cancel().catch(() => {});
        return { failure: deny(413, 'This record exceeds the local backup limit.') };
      }
      chunks.push(value);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return object(data) ? { data } : { failure: deny(400, 'A JSON object is required.') };
  } catch {
    return { failure: deny(400, 'Invalid JSON.') };
  }
}

function localApi({ filename, origin, env = process.env, now = Date.now }) {
  const readIbjaRetail = createIbjaRetailReader({ now });
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS news (id TEXT PRIMARY KEY, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS content (id TEXT PRIMARY KEY, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, payload TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS local_audit (recorded_at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS local_feature (name TEXT PRIMARY KEY, enabled INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS farm (owner TEXT NOT NULL, profile TEXT NOT NULL, payload TEXT NOT NULL,
      updated TEXT NOT NULL, PRIMARY KEY (owner, profile));
  `);

  const credentials = new Map();
  for (const [name, secret] of [['admin', env.AGRO_LOCAL_ADMIN_PASSWORD], ['editor', env.AGRO_LOCAL_EDITOR_PASSWORD]]) {
    if (secret?.length >= 16 && secret.length <= 1024) credentials.set(name, digest(secret));
  }
  if (!credentials.has('admin')) credentials.delete('editor');
  if (credentials.has('editor') && timingSafeEqual(credentials.get('admin'), credentials.get('editor'))) {
    credentials.delete('editor');
  }
  const sessions = new Map();
  let failures = 0;
  let blockedUntil = 0;

  const insertNews = db.prepare('INSERT INTO news VALUES (?, ?)');
  const insertContent = db.prepare('INSERT INTO content VALUES (?, ?)');
  const insertFeedback = db.prepare('INSERT INTO feedback VALUES (?, ?)');
  const saveFarm = db.prepare('INSERT INTO farm VALUES (?, ?, ?, ?) ON CONFLICT(owner, profile) DO UPDATE SET payload=excluded.payload, updated=excluded.updated');
  const getFarm = db.prepare('SELECT payload, updated FROM farm WHERE owner=? AND profile=?');
  const listNews = db.prepare('SELECT payload FROM news ORDER BY rowid DESC LIMIT 200');
  const listContent = db.prepare('SELECT payload FROM content ORDER BY rowid DESC LIMIT 200');
  const listFeedback = db.prepare('SELECT payload FROM feedback ORDER BY rowid DESC LIMIT 200');
  const removeNews = db.prepare('DELETE FROM news WHERE id=?');
  const findFeedback = db.prepare('SELECT payload FROM feedback WHERE id=?');
  const updateFeedback = db.prepare('UPDATE feedback SET payload=? WHERE id=?');
  const addAudit = db.prepare('INSERT INTO local_audit VALUES (?, ?, ?)');
  const listAudit = db.prepare('SELECT recorded_at, actor, action FROM local_audit ORDER BY rowid DESC LIMIT 100');
  const getFeature = db.prepare('SELECT enabled FROM local_feature WHERE name=?');
  const updateFeature = db.prepare('INSERT INTO local_feature VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET enabled=excluded.enabled');
  const audit = (actor, action) => addAudit.run(new Date(now()).toISOString(), actor, action);
  const weatherEnabled = () => getFeature.get('weather')?.enabled !== 0;
  const items = (query) => query.all().map(({ payload }) => JSON.parse(payload));

  function sessionFor(request) {
    const token = request.headers.get('cookie')?.match(/(?:^|;\s*)agro_local_staff=([a-f0-9]{64})(?:;|$)/)?.[1];
    const key = token && digest(token).toString('hex');
    const session = key && sessions.get(key);
    if (!session || session.exp <= now()) {
      if (session) sessions.delete(key);
      return null;
    }
    return { ...session, key };
  }

  async function handle(request) {
    const url = new URL(request.url);
    const route = url.pathname;
    const method = request.method;
    const read = method === 'GET';
    if (!read && request.headers.get('origin') !== origin) return deny(403, 'Same-origin request required.');

    if (read && route === '/api/weather') {
      return weather({ request, env: { WEATHERAPI_KEY: weatherEnabled() ? env.WEATHERAPI_KEY : undefined } });
    }
    if (read && route === '/api/bullion/retail' && env.AGRO_LOCAL_IBJA_RETAIL === '1') {
      const quote = await readIbjaRetail();
      return Response.json(quote, { status: quote.ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
    }
    if (read && ['/api/bullion/latest', '/api/bullion/history', '/api/mandi', '/api/rates'].includes(route)) {
      return Response.json({ ok: false, status: 'disabled', records: [], rates: null,
        message: 'This data feed is disabled on the local server.' }, { status: 503 });
    }

    const session = sessionFor(request);
    const authConfigured = credentials.has('admin');
    if (read && route === '/api/admin/session') {
      return Response.json({ ok: true, authConfigured, authenticated: Boolean(session),
        role: session?.role ?? null, expiresAt: session ? new Date(session.exp).toISOString() : null, local: true });
    }
    if (method === 'POST' && route === '/api/admin/login') {
      if (!authConfigured) return deny(503, 'Local staff sign-in is not configured.');
      if (now() < blockedUntil) {
        return Response.json({ ok: false, error: 'Too many attempts. Try again later.' },
          { status: 429, headers: { 'Retry-After': String(Math.ceil((blockedUntil - now()) / 1000)) } });
      }
      const { data, failure } = await readBody(request);
      if (failure) return failure;
      const password = typeof data.password === 'string' && data.password.length <= 1024 ? data.password : '';
      const name = text(data.username, 20).toLowerCase();
      const expected = credentials.get(name);
      if (!timingSafeEqual(digest(password), expected ?? Buffer.alloc(32)) || !expected) {
        if (++failures >= 5) {
          blockedUntil = now() + 60_000;
          failures = 0;
        }
        return deny(401, 'Invalid username or password.');
      }
      failures = 0;
      for (const [key, stored] of sessions) if (stored.exp <= now() || stored.role === name) sessions.delete(key);
      const token = randomBytes(32).toString('hex');
      const exp = now() + SESSION_TTL;
      sessions.set(digest(token).toString('hex'), { role: name, exp });
      audit(name, 'Signed in');
      return Response.json({ ok: true, role: name }, { headers: {
        'Set-Cookie': `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_TTL / 1000}`
      } });
    }
    if (method === 'POST' && route === '/api/admin/logout') {
      if (session) {
        sessions.delete(session.key);
        audit(session.role, 'Signed out');
      }
      return Response.json({ ok: true }, { headers: {
        'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`
      } });
    }
    if (read && route === '/api/admin/news') return Response.json({ ok: true, items: items(listNews) });

    if (method === 'POST' && route === '/api/feedback') {
      const { data, failure } = await readBody(request);
      if (failure) return failure;
      const message = text(data.message, 2000);
      if (message.length < 5) return deny(400, 'Enter a feedback message of at least five characters.');
      const id = randomUUID();
      insertFeedback.run(id, JSON.stringify({ id, name: text(data.name, 100), village: text(data.village, 100),
        category: text(data.category, 60), message, status: 'new' }));
      return Response.json({ ok: true, dbConnected: true }, { status: 201 });
    }

    if (!session) {
      return deny(route === '/api/farm' ? 401 : 403, 'Local staff sign-in required.');
    }
    if (read && route === '/api/admin/health') {
      return Response.json({ ok: true, environment: { 'Local SQLite': true, 'WeatherAPI configured': Boolean(env.WEATHERAPI_KEY?.trim()) },
        features: { weatherEnabled: weatherEnabled() }, recentLogs: [], audit: session.role === 'admin' ? listAudit.all() : [] });
    }
    if (method === 'POST' && route === '/api/admin/features') {
      if (session.role !== 'admin') return deny(403, 'Administrator access required.');
      const { data, failure } = await readBody(request);
      if (failure) return failure;
      if (data.feature !== 'weather' || typeof data.enabled !== 'boolean') return deny(400, 'Invalid feature setting.');
      updateFeature.run('weather', Number(data.enabled));
      audit(session.role, data.enabled ? 'Allowed local weather' : 'Paused local weather');
      return Response.json({ ok: true });
    }
    if (method === 'PATCH' && route === '/api/feedback') {
      const { data, failure } = await readBody(request);
      if (failure) return failure;
      const id = text(data.id, 36);
      if (!['new', 'resolved'].includes(data.status)) return deny(400, 'Invalid feedback status.');
      const previous = findFeedback.get(id);
      if (!previous) return deny(404, 'Feedback not found.');
      updateFeedback.run(JSON.stringify({ ...JSON.parse(previous.payload), status: data.status }), id);
      audit(session.role, data.status === 'resolved' ? 'Resolved feedback' : 'Reopened feedback');
      return Response.json({ ok: true });
    }
    if (route.startsWith('/api/admin/bullion/')) return deny(503, 'Bullion integrations are disabled.');
    if (read && route === '/api/admin/content') return Response.json({ ok: true, items: items(listContent) });
    if (read && route === '/api/feedback') return Response.json({ ok: true, items: items(listFeedback) });

    if (method === 'DELETE' && route === '/api/admin/news') {
      if (session.role !== 'admin') return deny(403, 'Administrator access required.');
      const removed = removeNews.run(url.searchParams.get('id') || '');
      if (removed.changes) audit(session.role, 'Removed a news article');
      return removed.changes ? Response.json({ ok: true }) : deny(404, 'Article not found.');
    }

    if (method === 'POST' && route === '/api/admin/news') {
      const { data, failure } = await readBody(request);
      if (failure) return failure;
      const title = text(data.title, 160);
      const content = text(data.content, 4000);
      const videoUrl = httpUrl(text(data.videoUrl, 400));
      const officialUrl = httpUrl(text(data.officialUrl, 400));
      if (!title || !content || videoUrl === null || officialUrl === null ||
          !['tg-news', 'india-news', 'schemes', 'weather', 'mandi'].includes(data.category)) {
        return deny(400, 'Provide a title, content, supported category and valid links.');
      }
      const id = randomUUID();
      insertNews.run(id, JSON.stringify({ id, title, content, sub: content, category: data.category,
        tag: text(data.tag, 40), video_url: videoUrl, official_url: officialUrl, created_at: new Date(now()).toISOString() }));
      audit(session.role, 'Published a news article');
      return Response.json({ ok: true, pushAuthorized: false }, { status: 201 });
    }

    if (method === 'POST' && route === '/api/admin/content') {
      if (session.role !== 'admin') return deny(403, 'Administrator access required.');
      const { data, failure } = await readBody(request);
      if (failure) return failure;
      const title = text(data.title, 160);
      if (!title || !['calculator', 'crop', 'scheme', 'source'].includes(data.itemType) || !object(data.payload)) {
        return deny(400, 'Enter an item type, title and JSON metadata object.');
      }
      const id = randomUUID();
      insertContent.run(id, JSON.stringify({ id, title, item_type: data.itemType, payload: data.payload, enabled: false }));
      audit(session.role, 'Saved an inactive reference record');
      return Response.json({ ok: true }, { status: 201 });
    }

    if (read && route === '/api/farm') {
      const profileId = url.searchParams.get('profileId') || '';
      const stored = getFarm.get(session.role, profileId);
      return stored ? Response.json({ ok: true, dbConnected: true, snapshot: JSON.parse(stored.payload), syncedAt: stored.updated })
        : deny(404, 'No local snapshot for this profile.');
    }
    if (method === 'POST' && route === '/api/farm') {
      const { data, failure } = await readBody(request);
      if (failure) return failure;
      const profile = data.profile;
      const groups = ['farms', 'transactions', 'logs', 'tasks', 'debts'];
      if (!object(profile) || !/^[\w-]{1,100}$/.test(text(profile.id, 101)) || profile.id !== profile.id.trim() ||
          !text(profile.name, 100) || groups.some((group) => !Array.isArray(data[group] ?? []) ||
            (data[group] ?? []).some((record) => !object(record) || record.profileId !== profile.id))) {
        return deny(400, 'Provide a valid profile and records belonging to that profile.');
      }
      const snapshot = { profiles: [profile], activeProfileId: profile.id };
      for (const group of groups) snapshot[group] = data[group] ?? [];
      const syncedAt = new Date(now()).toISOString();
      saveFarm.run(session.role, profile.id, JSON.stringify(snapshot), syncedAt);
      audit(session.role, 'Saved a farm snapshot');
      return Response.json({ ok: true, dbConnected: true, syncedAt });
    }
    return deny(404, 'Local integration unavailable.');
  }

  return { handle, close: () => db.close() };
}

module.exports = { localApi };
