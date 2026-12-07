/* Offline copy for the trailer.
   The network always wins when it answers, so a new deploy shows up exactly as it would without this file.
   The cache is only used when the network fails or takes too long: a venue with bad Wi-Fi, a reload on a plane. */

const CACHE = 'indoorsy-trailer';
const SLOW = 3500;   // ms to wait for the network before falling back to the stored copy

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// The page sends the list of files it loaded; store them (they come straight from the browser's HTTP cache).
self.addEventListener('message', e => {
  const keep = e.data && e.data.keep;
  if (!Array.isArray(keep)) return;
  e.waitUntil(caches.open(CACHE).then(cache => Promise.all(keep.map(async url => {
    try {
      const res = await fetch(url);
      if (res.ok) await cache.put(url, res);
    } catch (_) { /* keep whatever copy is already there */ }
  }))));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Page loads match without the query string, so ?scene=... still opens offline.
    const stored = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    const fresh = fetch(req).then(res => {
      if (res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    });
    if (!stored) return fresh;
    fresh.catch(() => {});
    return Promise.race([fresh, new Promise(done => setTimeout(() => done(stored), SLOW))]).catch(() => stored);
  })());
});
