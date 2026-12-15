// Loopback-only verification server for the production build. Never publish this server.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const root = path.resolve(__dirname, '..', 'dist');
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp'
};
const files = new Map();
let online = true;
const port = Number(process.env.AGRO_BROWSER_TEST_PORT || 4173);

const server = http.createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://127.0.0.1:4173');
  if (pathname === '/api/__verify-network') {
    if (request.method !== 'POST') return response.writeHead(405).end();
    const state = request.headers['x-preview-network'];
    if (state !== 'on' && state !== 'off') return response.writeHead(400).end();
    online = state === 'on';
    return response.writeHead(204, { 'Cache-Control': 'no-store' }).end();
  }
  if (!online) return request.socket.destroy();
  if (pathname.startsWith('/api/')) {
    return response.writeHead(503, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ ok: false, status: 'unavailable', message: 'Preview API fixture unavailable' }));
  }
  try {
    const decoded = decodeURIComponent(pathname);
    const route = decoded.endsWith('/') ? decoded + 'index.html' : decoded;
    const asset = files.get(route);
    if (!asset) return response.writeHead(404).end();
    return response.writeHead(200, {
      'Content-Type': asset.type,
      'Cache-Control': 'no-cache',
      'Content-Length': asset.body.length
    }).end(asset.body);
  } catch {
    return response.writeHead(404).end();
  }
});

async function start() {
  const fixture = await fs.readFile(path.join(__dirname, 'browser-preview.html'));
  files.set('/__verify.html', { type: contentTypes['.html'], body: fixture });
  const entries = await fs.readdir(root, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    const route = '/' + path.relative(root, file).split(path.sep).join('/');
    const type = contentTypes[path.extname(file)] || 'application/octet-stream';
    files.set(route, { type, body: await fs.readFile(file) });
  }
  server.listen(port, '127.0.0.1', () => {
    console.log(`Open http://127.0.0.1:${port}/__verify.html in a browser.`);
  });
}

start().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
