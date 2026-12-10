/* DukaanWhats PWA Service Worker
 * Strategies:
 *  - App shell (HTML/JS/CSS)   → Network first, fallback to cache when offline
 *  - Static assets (/_next/)   → Cache first, network fallback, stale-while-revalidate
 *  - Product images (Supabase) → Cache first, network fallback
 *  - Cross-origin / API        → Network only (don't break auth or analytics)
 */

const VERSION = 'dw-v1.0.0'
const STATIC_CACHE = `${VERSION}-static`
const RUNTIME_CACHE = `${VERSION}-runtime`
const IMAGE_CACHE = `${VERSION}-images`

const APP_SHELL = ['/', '/offline.html']

// Install: pre-cache the offline fallback and core assets
self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
  )
})

// Activate: clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => ![STATIC_CACHE, RUNTIME_CACHE, IMAGE_CACHE].includes(key))
          .map((key) => caches.delete(key))
      )
    )
  )
  self.clients.claim()
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Never cache auth / api / supabase RPC calls — always network
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/admin/') ||
    url.pathname.startsWith('/dashboard') ||
    url.hostname.includes('supabase.co') && (url.pathname.includes('/auth/') || url.pathname.startsWith('/rest/'))
  ) {
    return
  }

  // HTML navigations: network first, fallback to offline page
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy))
          return response
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/offline.html')))
    )
    return
  }

  // Supabase product images: cache first
  if (
    (url.hostname.includes('supabase.co') || url.hostname.includes('supabase.in')) &&
    (url.pathname.includes('/storage/') || /\.(png|jpg|jpeg|webp|gif|avif)$/i.test(url.pathname))
  ) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE))
    return
  }

  // Same-origin static assets: stale-while-revalidate
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || /\.(?:js|css|woff2?|ttf|png|jpg|jpeg|svg|webp|ico)$/i.test(url.pathname)) {
      event.respondWith(staleWhileRevalidate(request, STATIC_CACHE))
      return
    }
  }

  // Default: network, fall back to cache
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy))
        }
        return response
      })
      .catch(() => caches.match(request))
  )
})

function cacheFirst(request, cacheName) {
  return caches.match(request).then((cached) => {
    if (cached) return cached
    return fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone()
        caches.open(cacheName).then((cache) => cache.put(request, copy))
      }
      return response
    })
  })
}

function staleWhileRevalidate(request, cacheName) {
  return caches.open(cacheName).then((cache) =>
    cache.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone())
          return response
        })
        .catch(() => cached)
      return cached || networkFetch
    })
  )
}
