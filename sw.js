const C = 'tripboard-1.5.0';
const CORE = ['./', 'index.html', 'app.js?v=1.5.0', 'app.css?v=1.5.0', 'data/world.json', 'data/sigun.json', 'data/cities.json', 'data/airports.json', 'icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tripboard-') && k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const own = u.origin === location.origin;
  const font = u.hostname.endsWith('fonts.googleapis.com') || u.hostname.endsWith('fonts.gstatic.com');
  const tile = u.hostname.endsWith('tile.openstreetmap.org');
  if (!own && !font && !tile) return;
  if (own && (e.request.mode === 'navigate')) {
    e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(C).then((c) => c.put('index.html', cp)); return r; }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(tile ? 'tripboard-tiles' : C).then((c) => c.put(e.request, cp)); }
    return r;
  })));
});
