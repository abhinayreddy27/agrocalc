'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { Readable } = require('node:stream');
const { localApi } = require('./local-api');

const root = path.resolve(__dirname, '..');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp'
};

function staticHeaders() {
  const firstRule = fs.readFileSync(path.join(root, 'public', '_headers'), 'utf8').split(/\r?\n\r?\n/)[0];
  return Object.fromEntries(firstRule.split(/\r?\n/).slice(1).map((line) => {
    const separator = line.indexOf(':');
    return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
  }));
}

async function startLocal({ port = 4210, env = process.env, filename, assets = path.join(root, 'dist'), now } = {}) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Choose a valid local port.');
  if (!fs.existsSync(path.join(assets, 'index.html'))) throw Error('Run npm run build:vite before starting AgroCalc.');
  const common = { ...staticHeaders(), 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' };
  const dbFile = filename ?? path.join(root, '.agrocalc-local', 'agrocalc.sqlite');
  if (dbFile !== ':memory:') fs.mkdirSync(path.dirname(dbFile), { recursive: true, mode: 0o700 });
  let origin;
  let api;
  const server = http.createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (req, res) => {
    if (!api || req.headers.host !== new URL(origin).host || !req.url?.startsWith('/') || req.url.startsWith('//')) {
      res.writeHead(403, common).end();
      return;
    }
    try {
      const url = new URL(req.url, origin);
      if (url.pathname.startsWith('/api/')) {
        if (Number(req.headers['content-length']) > 512 * 1024) {
          req.resume();
          res.writeHead(413, { ...common, 'Content-Type': 'application/json' }).end('{"ok":false,"error":"Request too large."}');
          return;
        }
        const hasBody = !['GET', 'HEAD'].includes(req.method);
        const incoming = new Request(url, { method: req.method, headers: req.headers,
          ...(hasBody ? { body: Readable.toWeb(req), duplex: 'half' } : {}) });
        const result = await api.handle(incoming);
        if (!res.destroyed) {
          res.writeHead(result.status, { ...common, ...Object.fromEntries(result.headers) })
            .end(Buffer.from(await result.arrayBuffer()));
        }
        return;
      }
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, common).end();
        return;
      }
      const pathname = decodeURIComponent(url.pathname);
      const route = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
      const file = path.resolve(assets, '.' + route);
      const relative = path.relative(assets, file);
      if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
        res.writeHead(404, common).end();
        return;
      }
      let body;
      let extension = path.extname(file);
      try {
        body = await fsp.readFile(file);
      } catch (error) {
        if (error.code !== 'ENOENT' && error.code !== 'EISDIR') throw error;
        if (extension || !fs.existsSync(file + '.html')) {
          res.writeHead(404, common).end();
          return;
        }
        body = await fsp.readFile(file + '.html');
        extension = '.html';
      }
      res.writeHead(200, { ...common, 'Content-Type': types[extension] || 'application/octet-stream',
        'Content-Length': body.length, 'Cache-Control': pathname === '/sw.js' ? 'no-cache, no-store, must-revalidate' : 'no-cache' })
        .end(req.method === 'HEAD' ? undefined : body);
    } catch {
      if (!res.headersSent) res.writeHead(500, { ...common, 'Content-Type': 'application/json' });
      res.end('{"ok":false,"error":"Local request failed."}');
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  origin = `http://127.0.0.1:${server.address().port}`;
  try {
    api = localApi({ filename: dbFile, origin, env, now });
    if (dbFile !== ':memory:' && process.platform !== 'win32') fs.chmodSync(dbFile, 0o600);
  } catch (error) {
    server.close();
    throw error;
  }
  return { origin, close: () => new Promise((resolve) => server.close(() => { api.close(); resolve(); })) };
}

if (require.main === module) {
  startLocal({ port: Number(process.env.AGRO_LOCAL_PORT || 4210) })
    .then(({ origin }) => console.log(`AgroCalc local preview: ${origin}/`))
    .catch(() => {
      console.error('Could not start the local preview. Verify the build, SQLite support and port availability.');
      process.exitCode = 1;
    });
}

module.exports = { startLocal };
