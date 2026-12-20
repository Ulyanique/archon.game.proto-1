// ARCHON service worker: версионный кэш сборки, белый список локальной статики,
// network-first для навигации/HTML, cache-first для хешированных чанков /assets/ и SKIP_WAITING.
const VERSION = '__ARCHON_SW_VERSION__'
const CACHE = 'archon-' + VERSION
const PRECACHE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png']

const STATIC_EXT = /\.(?:webmanifest|svg|png|webp|jpg|jpeg|ico|wasm|js|css|woff2?)$/i
const API_DENY = /\/(?:api|analytics|telemetry)(?:\/|$)/i

function isCacheableResponse(res) {
  return !!res && res.status === 200 && (res.type === 'basic' || res.type === 'default')
}

function classifyRequest(req, origin) {
  if (req.method !== 'GET') return 'ignore'
  let url
  try {
    url = new URL(req.url)
  } catch {
    return 'ignore'
  }
  if (url.origin !== origin) return 'ignore'
  if (API_DENY.test(url.pathname)) return 'ignore'
  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
    return 'html'
  }
  if (url.pathname.includes('/assets/')) return 'immutable'
  if (STATIC_EXT.test(url.pathname)) return 'static'
  return 'ignore'
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE)
        await cache.addAll(PRECACHE)
      } catch {
        // В dev-окружении или при частичном офлайне пропускаем отсутствующие ресурсы
      }
      // При первой установке (когда активного контроллера ещё нет) активируемся сразу;
      // поверх открытой игры ждём явной команды SKIP_WAITING от клиента.
      const controlled = await self.clients.matchAll({ type: 'window', includeUncontrolled: false })
      if (!controlled || controlled.length === 0) {
        await self.skipWaiting()
      }
    })(),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k.startsWith('archon-') && k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

self.addEventListener('fetch', (e) => {
  const kind = classifyRequest(e.request, self.location.origin)
  if (kind === 'ignore') return

  if (kind === 'html') {
    // Network-first: всегда отдаём свежий index.html при наличии сети, чтобы не залипать на старой сборке
    e.respondWith(
      (async () => {
        try {
          const fresh = await fetch(e.request)
          if (isCacheableResponse(fresh)) {
            const cache = await caches.open(CACHE)
            cache.put(e.request, fresh.clone()).catch(() => {})
          }
          return fresh
        } catch {
          const cache = await caches.open(CACHE)
          return (await cache.match(e.request)) || (await cache.match('./index.html')) || (await cache.match('./'))
        }
      })(),
    )
    return
  }

  if (kind === 'immutable') {
    // Cache-first для контент-хешированных файлов /assets/*
    e.respondWith(
      (async () => {
        const cache = await caches.open(CACHE)
        const hit = await cache.match(e.request)
        if (hit) return hit
        const res = await fetch(e.request)
        if (isCacheableResponse(res)) {
          cache.put(e.request, res.clone()).catch(() => {})
        }
        return res
      })(),
    )
    return
  }

  // Stale-while-revalidate для локальной статики из белого списка (иконки, манифест и др.)
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const cached = await cache.match(e.request)
      const network = fetch(e.request)
        .then((res) => {
          if (isCacheableResponse(res)) cache.put(e.request, res.clone()).catch(() => {})
          return res
        })
        .catch(() => cached)
      return cached || network
    })(),
  )
})
