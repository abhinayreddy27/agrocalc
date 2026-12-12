const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const origin = 'https://agrocalcc.pages.dev';
const cache = new Map();
const handlers = new Map();
let online = true;
const cacheKey = (request) => typeof request === 'string' ? new URL(request, origin).href : request.url;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'sw.js'), 'utf8'), {
  URL,
  Response,
  self: {
    location: { origin },
    addEventListener: (name, handler) => handlers.set(name, handler)
  },
  caches: {
    open: async () => ({ put: async (request, response) => cache.set(cacheKey(request), response) }),
    match: async (request) => cache.get(cacheKey(request))?.clone()
  },
  fetch: async (req) => {
    if (!online) throw new Error('offline');
    return new Response(new URL(req.url).pathname);
  }
});

function request(route, mode = 'navigate') {
  let response;
  handlers.get('fetch')({
    request: { url: origin + route, method: 'GET', mode },
    respondWith: (result) => { response = result; }
  });
  return response;
}

(async () => {
  const route = '/calculators/dharani/';
  cache.set(origin + '/index.html', new Response('home shell'));
  assert.equal(await (await request(route)).text(), route);
  online = false;
  assert.equal(await (await request(route)).text(), route);
  assert.equal(await (await request('/')).text(), 'home shell');
  assert.equal((await request('/calculators/loan/')).status, 503);
  const market = await request('/api/mandi', 'cors');
  assert.equal(market.status, 503);
  assert.equal((await market.json()).offline, true);
  console.log('✓ Offline navigation preserves cached pages and unvisited pages report unavailable');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
