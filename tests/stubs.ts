const gradient = () => ({ addColorStop() {} })
const ctx2d = new Proxy({}, {
  get: (_t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? gradient : () => {}),
  set: () => true,
})
;(globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {}, exitPointerLock() {} }
;(globalThis as any).window = globalThis
try { Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [], gpu: undefined, serviceWorker: undefined, userAgent: 'node' }, configurable: true }) } catch { /* уже задан */ }
;(globalThis as any).addEventListener = () => {}
