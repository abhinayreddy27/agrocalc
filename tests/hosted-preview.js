'use strict';

const assert = require('node:assert/strict');
const catalog = require('../scripts/calculator-catalog.json');

const production = 'https://agrocalcc.pages.dev';
const base = new URL(process.argv[2] || 'https://invalid.example');
assert.match(base.origin, /^https:\/\/[a-z0-9-]+\.agrocalcc\.pages\.dev$/, 'Supply the verified Cloudflare Pages preview URL.');

async function read(route) {
  return fetch(new URL(route, base), { redirect: 'manual', signal: AbortSignal.timeout(10000) });
}

async function verifyPreview() {
  const home = await read('/');
  assert.equal(home.status, 200);
  assert.match(home.headers.get('x-robots-tag') || '', /\bnoindex\b/i);
  assert.ok(home.headers.has('content-security-policy'));
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await home.text(), /rel="canonical" href="https:\/\/agrocalcc\.pages\.dev\//);

  const sitemap = await read('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  const sitemapUrls = new Set([...((await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g))].map((match) => match[1]));
  const ids = Object.keys(catalog);
  for (let index = 0; index < ids.length; index += 8) {
    await Promise.all(ids.slice(index, index + 8).map(async (id) => {
      const slug = id.slice(5);
      const route = `/calculators/${slug}/`;
      const canonical = production + route;
      const response = await read(route);
      assert.equal(response.status, 200, route);
      assert.match(response.headers.get('x-robots-tag') || '', /\bnoindex\b/i, route);
      const body = await response.text();
      assert.ok(body.includes(`rel="canonical" href="${canonical}"`), canonical);
      assert.ok(body.includes(`href="/#/${slug}"`), route);
      assert.ok(sitemapUrls.has(canonical), canonical);
    }));
  }
  console.log(`Verified ${ids.length} preview pages, noindex, canonical URLs and sitemap entries.`);

  for (const [route, expected] of [
    ['/api/weather?lat=91&lon=78', 'invalid'],
    ['/api/mandi?state=Telangana', 'unconfigured'],
    ['/api/bullion/latest', 'disabled'],
    ['/api/bullion/history', 'disabled']
  ]) {
    const response = await read(route);
    assert.match(response.headers.get('content-type') || '', /application\/json/, route);
    assert.equal((await response.json()).status, expected, route);
    console.log(`${response.status} ${expected} ${route.split('?')[0]}`);
  }

  const worker = await read('/sw.js');
  assert.equal(worker.status, 200);
  assert.match(worker.headers.get('cache-control') || '', /no-cache|no-store/);
}

verifyPreview().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
