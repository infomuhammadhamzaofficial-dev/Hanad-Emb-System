// ====================================================================
// Hamza Flow - Service Worker for PWA (Offline-First & Resilient)
// ====================================================================

const CACHE_NAME = 'craftflow-cache-v100';
const STATIC_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './db.js',
  './data.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-192.svg',
  './icon-512.svg'
];

// Install Event: Pre-cache static shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Activate Event: Clear all outdated caches to free up storage immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch Event: Cache-First with ignoreSearch for static assets, no duplicate query entries
self.addEventListener('fetch', (event) => {
  // Let cross-origin Neon Cloud API and CDN requests pass straight to network
  if (!event.request.url.startsWith(self.location.origin)) {
    return;
  }

  // Avoid non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  const url = new URL(event.request.url);

  // 1. Navigation requests (Network-First so fresh HTML always loads when online, offline falls back to cache)
  if (event.request.mode === 'navigate' || event.request.destination === 'document') {
    event.respondWith(
      fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone1 = networkResponse.clone();
          const clone2 = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put('./index.html', clone1);
            cache.put('./', clone2);
          });
        }
        return networkResponse;
      }).catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  // 2. Static Assets (Network-First for JS/CSS/HTML so updates apply immediately; Cache-First for icons)
  const pathLower = url.pathname.toLowerCase();
  const isCodeAsset = pathLower.endsWith('.js') || pathLower.endsWith('.css') || pathLower.endsWith('.html');
  if (isCodeAsset) {
    event.respondWith(
      fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            const cleanRequest = new Request(url.origin + url.pathname, { method: 'GET' });
            cache.put(cleanRequest, resClone);
          });
        }
        return networkResponse;
      }).catch(() => caches.match(event.request, { ignoreSearch: true }))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;
      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const resClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            const cleanRequest = new Request(url.origin + url.pathname, { method: 'GET' });
            cache.put(cleanRequest, resClone);
          });
        }
        return networkResponse;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
