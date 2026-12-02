const CACHE_NAME = 'agrocalc-v36';
const STATIC_ASSETS = [
  './',
  './index.html',
  './css/tokens.css',
  './css/tokens.css?v=36',
  './style.css',
  './style.css?v=36',
  './app.js',
  './manifest.json',
  './favicon.png',
  './icons/logo.png',
  './icons/favicon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './screenshots/screenshot-wide.png',
  './screenshots/screenshot-narrow.png',
  './images/hero-farmer.svg',
  './js/rates.config.js',
  './js/icons.js',
  './js/icons.js?v=32',
  './js/core.js',
  './js/exports.js',
  './js/agri-tools.js',
  './js/extra-tools.js',
  './js/extra-tools.js?v=32',
  './js/price-compare.js',
  './js/price-compare.js?v=34',
  './js/live-agri.js',
  './js/farm-manager.js',
  './js/disease-schemes.js',
  './js/admin-panel.js',
  './js/bullion.js',
  './js/platform.js',
  './js/calc-shell.js',
  './js/calc-shell.js?v=32',
  './gold-silver-rates.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        STATIC_ASSETS.map((url) => cache.add(url).catch(() => null))
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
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

  // Navigation requests: network-first with cached index.html offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Code assets (JS/CSS): network-first so deployments take effect immediately, cached offline fallback
  if (url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, copy));
          }
          return networkRes;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Static images/icons: cache-first with background revalidation
  event.respondWith(
    caches.match(request).then((cached) => {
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
