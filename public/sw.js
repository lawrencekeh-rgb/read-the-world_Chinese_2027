// Offline support, and updates that arrive by themselves.
const CACHE = 'read-the-world-1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || request.cache === 'no-store') return
  const save = r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(request, c))) } return r }
  const opts = { ignoreVary: true }
  // The page itself: always ask the network for the newest version first.
  if (request.mode === 'navigate') e.respondWith(fetch(url.pathname, { cache: 'no-cache' }).then(save).catch(() => caches.match(request, { ...opts, ignoreSearch: true })))
  // Files in assets/ get a new name when they change, so a cached copy is always right.
  else if (url.pathname.includes('/assets/')) e.respondWith(caches.match(request, opts).then(hit => hit || fetch(request).then(save)))
  // The dictionary and icons: answer from the cache at once, and refresh the copy for next time.
  else e.respondWith(caches.match(request, opts).then(hit => {
    const fresh = fetch(request, { cache: 'no-cache' }).then(save)
    if (hit) { e.waitUntil(fresh.catch(() => {})); return hit }
    return fresh
  }))
})
