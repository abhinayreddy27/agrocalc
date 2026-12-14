const CACHE_NAME = 'agrocalc-v98';
const STATIC_ASSETS = [
  './',
  './index.html',
  './css/tokens.css',
  './css/workspace.css?v=58',
  './css/signature.css?v=70',
  './css/studio.css?v=3',
  './css/home-widgets.css?v=8',
  './css/tokens.css?v=51',
  './style.css',
  './style.css?v=72',
  './app.js?v=92',
  './manifest.json',
  './favicon.png',
  './icons/logo.png',
  './icons/signature.svg',
  './icons/favicon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './screenshots/screenshot-wide.png',
  './screenshots/screenshot-narrow.png',
  './images/hero-farmer.svg',
  './images/signature-fields.svg',
  './js/db.js?v=44',
  './js/rates.config.js?v=68',
  './js/rates.config.js',
  './js/icons.js?v=44',
  './js/core.js?v=79',
  './js/exports.js?v=45',
  './js/exports.js',
  './js/agri-tools.js?v=44',
  './js/extra-tools.js?v=78',
  './js/price-compare.js?v=44',
  './js/live-agri.js?v=75',
  './js/farm-manager.js?v=78',
  './js/disease-schemes.js?v=44',
  './js/admin-panel.js?v=77',
  './js/bullion.js?v=66',
  './js/platform.js?v=65',
  './js/calc-shell.js?v=69',
  './js/calculator-modes.js?v=56',
  './calculators/',
  './css/directory.css?v=1',
  './js/directory.js?v=1',
  './about/',
  './privacy/',
  './terms/',
  './contact/',
  './gold-silver-rates.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const entry = new URL('./index.html', self.location.href);
    const response = await fetch(entry, { cache: 'reload' });
    if (!response.ok) throw new Error('Application shell unavailable');
    const html = await response.clone().text();
    const bundle = [...html.matchAll(/(?:href|src)="([^"]+\.(?:css|js|png|svg|webp)(?:\?[^"]*)?)"/g)]
      .map((match) => new URL(match[1], entry))
      .filter((url) => url.origin === self.location.origin)
      .map((url) => url.href);
    await cache.put(entry, response);
    await Promise.all([...new Set(bundle)].map((url) => cache.add(url)));
    await Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url)));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key.startsWith('agrocalc-v') && key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never serve index.html for API routes; return structured offline JSON on failure
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/functions/')) {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(
          JSON.stringify({
            ok: false,
            offline: true,
            status: 'offline',
            error: 'Offline: live data requires an internet connection. All calculators remain available offline.'
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json; charset=utf-8' }
          }
        )
      )
    );
    return;
  }

  // Preserve the identity of visited documents during offline navigation.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (res) => {
          if (res && res.ok) {
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(request, res.clone());
            } catch {}
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(request, { cacheName: CACHE_NAME });
          if (cached) return cached;
          if (url.pathname === '/' || url.pathname === '/index.html') {
            const home = await caches.match('./index.html', { cacheName: CACHE_NAME });
            if (home) return home;
          }
          return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page unavailable offline</title><main><h1>Page unavailable offline</h1><p>Reconnect to open this page, or return to your cached calculators.</p><a href="/">Open AgroCalc</a></main></html>', {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        })
    );
    return;
  }

  // Code assets (JS/CSS): instant cache-first for versioned (?v=) URLs, stale-while-revalidate for unversioned
  if (url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
    if (url.search && url.search.includes('v=')) {
      event.respondWith(
        caches.match(request, { cacheName: CACHE_NAME }).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((networkRes) => {
            if (networkRes && networkRes.ok) {
              const copy = networkRes.clone();
              caches.open(CACHE_NAME).then((c) => c.put(request, copy));
            }
            return networkRes;
          });
        })
      );
      return;
    }
    event.respondWith(
      caches.match(request, { cacheName: CACHE_NAME }).then((cached) => {
        const net = fetch(request)
          .then((networkRes) => {
            if (networkRes && networkRes.ok) {
              const copy = networkRes.clone();
              caches.open(CACHE_NAME).then((c) => c.put(request, copy));
            }
            return networkRes;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
    return;
  }

  // Static images/icons: cache-first with background revalidation
  event.respondWith(
    caches.match(request, { cacheName: CACHE_NAME }).then((cached) => {
      const fetchPromise = fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, copy));
          }
          return networkRes;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});

// Background Sync Listener
self.addEventListener('sync', (event) => {
  event.waitUntil(Promise.resolve());
});

// Periodic Background Sync Listener
self.addEventListener('periodicsync', (event) => {
  event.waitUntil(Promise.resolve());
});

// Push Notification Listener
self.addEventListener('push', (event) => {
  let data = { title: 'AgroCalc Alert', body: 'New agricultural scheme or weather update available!' };
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'AgroCalc Update', {
      body: data.body || '',
      icon: './icons/favicon.png',
      badge: './icons/favicon.png',
      vibrate: [200, 100, 200],
      tag: 'agrocalc-alert',
      data: { url: './' }
    })
  );
});

// Client PostMessage Trigger for Local PWA Push Alerts & SW SkipWaiting Updates
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    self.registration.showNotification(event.data.title || 'AgroCalc Alert', {
      body: event.data.body || '',
      icon: event.data.icon || './icons/favicon.png',
      badge: './icons/favicon.png',
      vibrate: [200, 100, 200],
      tag: 'agrocalc-instant-alert',
      data: { url: './' }
    });
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('./');
      }
    })
  );
});
