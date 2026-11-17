const CACHE_NAME = 'agrocalc-v22';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './favicon.png',
  './icons/logo.png',
  './icons/favicon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './screenshots/screenshot-wide.png',
  './screenshots/screenshot-narrow.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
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
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      return cachedResponse || fetch(event.request).catch(() => {
        return caches.match('./index.html');
      });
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
    } catch(e) {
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

// Client PostMessage Trigger for Local PWA Push Alerts
self.addEventListener('message', (event) => {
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
