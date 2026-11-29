const CACHE_NAME_FINAL = 'govprep-bd-v12-gemini';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/app.js',
  './assets/app.js?v=20261129gemini1',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './data/app.js',
  './data/app.js?v=20260819final'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME_FINAL)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== CACHE_NAME_FINAL).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME_FINAL).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
