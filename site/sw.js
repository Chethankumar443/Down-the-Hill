const CACHE = 'dtw-v1'
const SHELL = [
  './',
  'index.html',
  'css/ui.css',
  'manifest.webmanifest',
  'assets/ui/icon.svg',
  'assets/ui/hanken.woff2',
  'assets/ui/maps.json',
  'assets/ui/map_classic.svg',
  'assets/ui/map_switchback.svg',
]

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return
  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone()
          caches.open(CACHE).then(c => c.put(req, copy))
        }
        return res
      }).catch(() => cached)
      return cached || net
    })
  )
})
