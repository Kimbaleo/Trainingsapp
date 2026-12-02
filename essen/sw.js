// Offline-Cache der Ernährungs-App. Bei Änderungen VERSION erhöhen.
const VERSION = 'essen-v1';
const FILES = [
  './', './index.html', './style.css', './manifest.webmanifest',
  './js/main.js', './js/essen.js', './js/foods.js', './js/nutrition.js', './js/ki.js', './js/github.js',
  './icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('essen-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Netz zuerst (damit Updates sofort ankommen), offline aus dem Cache.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
