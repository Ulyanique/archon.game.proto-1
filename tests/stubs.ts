const ctx2d = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true })
;(globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d, style: {} }), addEventListener() {}, exitPointerLock() {} }
;(globalThis as any).window = globalThis
;(globalThis as any).addEventListener = () => {}
