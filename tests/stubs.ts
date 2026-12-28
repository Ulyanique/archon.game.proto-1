const gradient = () => ({ addColorStop() {} })
const ctx2d = new Proxy({}, {
  get: (_t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? gradient : () => {}),
  set: () => true,
})
;(globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {}, exitPointerLock() {} }
;(globalThis as any).window = globalThis
try { Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [], gpu: undefined, serviceWorker: undefined, userAgent: 'node' }, configurable: true }) } catch { /* уже задан */ }
if (typeof globalThis.localStorage === 'undefined') {
  const mem = new Map<string, string>()
  ;(globalThis as any).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, String(v)) },
    removeItem: (k: string) => { mem.delete(k) },
    clear: () => mem.clear(),
  }
}
;(globalThis as any).addEventListener = () => {}
// SMAAPass из three грузит свои текстуры через Image().src (data URI, onload асинхронный):
// в Node загрузка не завершается, рендера здесь всё равно нет — нужен только конструктор.
if (typeof (globalThis as any).Image === 'undefined') {
  ;(globalThis as any).Image = class {
    src = ''
    onload: (() => void) | null = null
  }
}
