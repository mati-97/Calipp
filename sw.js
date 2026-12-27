// Najpierw sieć (aby dostać aktualizacje), bez internetu kopia z pamięci.
const C = 'calipp-6';
const FILES = ['./','index.html','data.js?v=6','app.js?v=6','ui.js?v=6','manifest.json','logo-192.png','logo-512.png','logo-maskable.png'];
const FONT = 'https://fonts.googleapis.com/css2?family=VT323&display=swap';
// czcionka musi być dostępna także offline
async function cacheFont(c) {
  const r = await fetch(FONT);
  const css = await r.clone().text();
  await c.put(FONT, r);
  await c.addAll([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]));
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(async c => {
    await c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})));
    await cacheFont(c).catch(() => {});
  }));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || ![location.origin, 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'].includes(new URL(e.request.url).origin)) return;
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});
