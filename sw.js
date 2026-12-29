// Keeps the whole app on the phone so it opens instantly and works offline.
// Change VERSION here and in js/app.js with every release, or phones keep the
// old copy. A new version takes over once the app has been fully closed, so a
// page never mixes files from two versions.
const VERSION = '7';
const CACHE = 'bulk-log-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/logic.js', 'js/foods.js', 'js/scan.js', 'js/sheet.js', 'js/find.js', 'js/describe.js', 'js/photos.js', 'data/usda.json',
  'vendor/zxing-reader.js', 'vendor/zxing_reader.wasm', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bulk-log-') && k !== CACHE).map(k => caches.delete(k)))));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
