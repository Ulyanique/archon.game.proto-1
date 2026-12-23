import { JSDOM } from 'jsdom'
const dom = new JSDOM('<!doctype html><div id="root"></div>', { pretendToBeVisual: true, url: 'http://localhost/' })
const w: any = dom.window
const ctx2d = new Proxy(
  {},
  {
    get: (_t, k) =>
      k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {},
    set: () => true,
  },
)
w.HTMLCanvasElement.prototype.getContext = () => ctx2d
const g: any = globalThis
g.window = w; g.document = w.document; g.Element = w.Element; g.HTMLElement = w.HTMLElement; g.Node = w.Node
// Keep global DOM constructors from the same realm as window.dispatchEvent in jsdom.
g.Event = w.Event; g.CustomEvent = w.CustomEvent; g.MouseEvent = w.MouseEvent; g.KeyboardEvent = w.KeyboardEvent
g.localStorage = w.localStorage
Object.defineProperty(g, 'navigator', { value: { getGamepads: () => [], gpu: undefined, serviceWorker: undefined, userAgent: 'node Chrome' }, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
g.requestAnimationFrame = (f: any) => setTimeout(f, 16)
