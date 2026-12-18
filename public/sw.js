const CACHE_NAME = 'agrocalc-v66';
const STATIC_ASSETS = [
  './',
  './index.html',
  './css/tokens.css',
  './css/tokens.css?v=64',
  './style.css',
  './style.css?v=64',
  './js/seo-routes.js?v=62',
  './js/market-store.js?v=60',
  './js/features-v4.js?v=64',
  './app.js?v=66',
  './manifest.json',
  './favicon.png',
  './icons/logo.png',
  './icons/logo-sm.png',
  './icons/favicon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './screenshots/screenshot-wide.png',
  './screenshots/screenshot-narrow.png',
  './images/hero-farmer.svg',
  './js/db.js?v=44',
  './js/rates.config.js?v=44',
  './js/calculator-registry.js?v=55',
  './js/icons.js?v=44',
  './js/core.js?v=64',
  './js/exports.js?v=60',
  './js/agri-tools.js?v=62',
  './js/extra-tools.js?v=62',
  './js/price-compare.js?v=62',
  './js/live-agri.js?v=60',
  './js/farm-manager.js?v=60',
  './js/disease-schemes.js?v=53',
  './js/admin-panel.js?v=44',
  './js/bullion.js?v=64',
  './js/platform.js?v=62',
  './js/calc-shell.js?v=64',
  './js/telemetry.js?v=56',
  './js/seo-widget.js?v=60',
  './gold-silver-rates',
  './gold-silver-rates.html',
  './vaddi-calculator.html',
  './gunta-to-gajam.html',
  './acre-to-gunta.html',
  './paddy-calculator.html',
  './mirchi-kaata.html',
  './meter-vaddi.html',
  './fertilizer-calculator.html',
  './gold-calculator.html',
  './land-partition.html',
  './loan-emi-calculator.html',
  './paddy-yield-calculator.html',
  './mandi-prices.html',
  './village-weather.html',
  './te/vaddi-calculator.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        STATIC_ASSETS.map((url) => cache.add(url).catch(() => null))
      );
    })
  );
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
            caches.open(CACHE_NAME).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const direct = await caches.match(request);
          if (direct) return direct;
          const cleanPath = url.pathname.replace(/\/+$/, '') || '/index';
          const htmlMatch = (await caches.match('.' + cleanPath + '.html')) || (await caches.match(cleanPath + '.html'));
          if (htmlMatch) return htmlMatch;
          return caches.match('./index.html');
        })
    );
    return;
  }

  // Code assets (JS/CSS): instant cache-first for versioned (?v=) URLs, stale-while-revalidate for unversioned
  if (url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
    if (url.search && url.search.includes('v=')) {
      event.respondWith(
        caches.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((networkRes) => {
            if (networkRes && networkRes.ok) {
              const copy = networkRes.clone();
              caches.open(CACHE_NAME).then((c) => c.put(request, copy)).catch(() => {});
            }
            return networkRes;
          });
        })
      );
      return;
    }
    event.respondWith(
      caches.match(request).then((cached) => {
        const net = fetch(request)
          .then((networkRes) => {
            if (networkRes && networkRes.ok) {
              const copy = networkRes.clone();
              caches.open(CACHE_NAME).then((c) => c.put(request, copy)).catch(() => {});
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
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(request, copy)).catch(() => {});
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
  if (event.origin && event.origin !== self.location.origin) return;
  const sourceUrl = event.source && 'url' in event.source ? String(event.source.url || '') : '';
  if (sourceUrl && !sourceUrl.startsWith(self.location.origin)) return;

  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    event.waitUntil(
      self.registration.showNotification(event.data.title || 'AgroCalc Alert', {
        body: event.data.body || '',
        icon: event.data.icon || './icons/favicon.png',
        badge: './icons/favicon.png',
        vibrate: [200, 100, 200],
        tag: 'agrocalc-instant-alert',
        data: { url: './' }
      })
    );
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
