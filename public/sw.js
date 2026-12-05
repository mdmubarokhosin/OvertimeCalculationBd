const CACHE_NAME = 'ot-tracker-v3';
// Immutable assets: content-hashed builds and static files that never change
// for a given URL. Safe to serve cache-first.
const IMMUTABLE_PATTERNS = ['/_next/static/', '/logo.svg', '/manifest.json'];
// Precache the shell so the app opens instantly and works offline.
const STATIC_ASSETS = ['/', '/manifest.json', '/logo.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url;

  // Firebase RTDB: always try the network first, fall back to the last
  // cached response when offline.
  if (url.includes('firebaseio.com')) {
    event.respondWith(fetch(event.request).then((response) => {
      const clone = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
      return response;
    }).catch(() => caches.match(event.request)));
    return;
  }

  // Page navigations: network-first so every deploy reaches users
  // immediately; fall back to cache when offline.
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then((response) => {
      const clone = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
      return response;
    }).catch(() => caches.match(event.request).then((cached) => cached || caches.match('/'))));
    return;
  }

  // Same-origin requests only from here on.
  if (!url.startsWith(self.location.origin)) return;

  // Immutable hashed/static assets: cache-first (fast, offline-safe).
  if (IMMUTABLE_PATTERNS.some((p) => url.includes(p))) {
    event.respondWith(caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });
    }));
    return;
  }

  // Everything else (JS chunks, RSC payloads, fonts…): network-first with a
  // cache fallback, so a new build is always picked up while offline use
  // still works.
  event.respondWith(fetch(event.request).then((response) => {
    if (response.ok && response.type === 'basic') {
      const clone = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
    }
    return response;
  }).catch(() => caches.match(event.request)));
});
