export interface SwUpdateHandle {
  applyUpdate: () => void
}

/** Регистрирует `./sw.js` и вызывает `onUpdate`, когда новая сборка готова к активации (`waiting`). */
export function registerServiceWorker(onUpdate: (handle: SwUpdateHandle) => void): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !navigator.serviceWorker) return
  if (typeof location === 'undefined' || !location.protocol.startsWith('http')) return

  let refreshing = false
  navigator.serviceWorker.addEventListener?.('controllerchange', () => {
    if (refreshing) return
    refreshing = true
    location.reload()
  })

  const notifyWaiting = (worker: ServiceWorker | null | undefined) => {
    if (!worker) return
    onUpdate({
      applyUpdate: () => {
        worker.postMessage({ type: 'SKIP_WAITING' })
      },
    })
  }

  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) {
        notifyWaiting(reg.waiting)
      }
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing
        if (!installing) return
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            notifyWaiting(reg.waiting ?? installing)
          }
        })
      })
    })
    .catch(() => {})
}
