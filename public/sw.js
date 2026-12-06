/* TributeTrack service worker — offline app shell + runtime caching */
const CACHE = 'tt-pwa-v2'
const PRECACHE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/offline.html',
  '/icons/icon-96.png',
  '/icons/icon-144.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await Promise.all(PRECACHE.map((u) => cache.add(u).catch(() => {})))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
      const clients = await self.clients.matchAll()
      clients.forEach((c) => c.postMessage({ type: 'SW_UPDATED' }))
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // Cross-origin requests (Supabase API) always go to the network — never cached
  if (url.origin !== self.location.origin) return

  // Navigation requests: network-first, fall back to the cached shell, then offline page
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const net = await fetch(req)
          if (net && net.ok) {
            const cache = await caches.open(CACHE)
            cache.put('/index.html', net.clone())
          }
          return net
        } catch {
          const cache = await caches.open(CACHE)
          const shell = await cache.match('/index.html')
          if (shell) return shell
          return caches.match('/offline.html')
        }
      })(),
    )
    return
  }

  // Hashed build assets: stale-while-revalidate.
  // NOTE: respondWith must receive a real Response — never a promise resolving to undefined.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE)
        const cached = await cache.match(req)
        const network = fetch(req).then((res) => {
          if (res && res.ok) cache.put(req, res.clone())
          return res
        })
        if (cached) {
          // Serve the cached asset now and refresh in the background.
          network.catch(() => {})
          return cached
        }
        return network
      })(),
    )
    return
  }

  // Other same-origin static files: cache-first with network fallback
  // NOTE: wrap the network fetch in try/catch so a failed request falls back
  // to cache/offline instead of rejecting respondWith (which logs "Failed to fetch").
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const cached = await cache.match(req)
      if (cached) return cached
      try {
        const net = await fetch(req)
        if (net && net.ok) cache.put(req, net.clone())
        return net
      } catch {
        return caches.match(req) || (await caches.match('/offline.html'))
      }
    })(),
  )
})
