// Offline support: pages come from the network first, everything else from the cache first.
const CACHE = 'read-the-world-1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const { request } = e
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  const save = r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(request, c))) } return r }
  if (request.mode === 'navigate') e.respondWith(fetch(request).then(save).catch(() => caches.match(request, { ignoreSearch: true, ignoreVary: true })))
  else e.respondWith(caches.match(request, { ignoreVary: true }).then(hit => hit || fetch(request).then(save)))
})
