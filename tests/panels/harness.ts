// Эталон bec24a9: записан до выделения контроллеров и слоёв панелей.
import '../jsdomsetup'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { audio } from '../../src/engine/audio'
import { engine } from '../../src/engine/engine'
import { mulberry } from '../../src/engine/noise'
import { newCharacter, useGame } from '../../src/game/store'

const result: Record<string, string> = {},
  host = document.getElementById('root')!,
  root = createRoot(host)
const initial = useGame.getInitialState(),
  data = Object.fromEntries(Object.entries(initial).filter(([, v]) => typeof v !== 'function'))
const original = {
  quality: engine.applyQuality,
  close: engine.closeUI,
  volumes: audio.setVolumes,
  random: Math.random,
  error: console.error,
  getContext: window.HTMLCanvasElement.prototype.getContext,
  setTimeout: globalThis.setTimeout,
  clearTimeout: globalThis.clearTimeout,
}
let calls: unknown[] = [],
  draw: unknown[] = [],
  errors: unknown[][] = [],
  timers: (() => void)[] = []
const state = () => useGame.getState()
const ctx = new Proxy(
  {},
  {
    set: (_t, k, v) => {
      draw.push(['set', k, v])
      return true
    },
    get:
      (_t, k) =>
      (...args: unknown[]) => {
        draw.push([k, ...args])
      },
  },
)
const record = (name: string) => {
  result[name] = createHash('sha256')
    .update(
      JSON.stringify([
        host.innerHTML,
        draw,
        calls,
        state().settings,
        state().inventory,
        state().money,
        state().flags,
        state().hacked,
        state().character.xp,
      ]),
    )
    .digest('hex')
  draw = []
  calls = []
}
const click = async (el: HTMLElement | undefined) => {
  assert.ok(el)
  await act(async () => {
    el.click()
    await new Promise((r) => original.setTimeout(r, 5))
  })
}
const button = (name: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim().startsWith(name))
const reset = async () => {
  await act(async () => root.render(null))
  calls = []
  draw = []
  timers = []
  const r = mulberry(173)
  Math.random = r
  await act(async () =>
    useGame.setState(
      {
        ...initial,
        ...structuredClone(data),
        screen: 'game',
        character: { ...newCharacter(), invested: { hacking: 60, science: 60 } },
        inventory: { w_pistol: 1, m_stim: 3, c_scrap: 8, c_powder: 5, a_9mm: 24, q_package: 1 },
        money: 1000,
        equipped: { weapon: 'w_pistol', armor: null },
        quick: ['w_pistol', 'm_stim', null, null, null, null, null, null],
        note: (...args) => {
          calls.push(['note', ...args])
        },
      },
      true,
    ),
  )
}

export function install() {
  console.error = (...args) => {
    errors.push(args)
  }
  engine.applyQuality = () => {
    calls.push(['quality'])
  }
  engine.closeUI = () => {
    calls.push(['close'])
    useGame.setState({ terminal: null, shop: null, menu: null })
  }
  audio.setVolumes = () => {
    calls.push(['volumes'])
  }
  window.HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
    return this.width === 1180 ? ctx : original.getContext.apply(this, args as never)
  } as typeof original.getContext
}
export async function cleanup() {
  await act(async () => root.unmount())
  engine.applyQuality = original.quality
  engine.closeUI = original.close
  audio.setVolumes = original.volumes
  Math.random = original.random
  console.error = original.error
  window.HTMLCanvasElement.prototype.getContext = original.getContext
  globalThis.setTimeout = original.setTimeout
  globalThis.clearTimeout = original.clearTimeout
}
export { button, calls, click, draw, errors, host, original, record, reset, result, root, state, timers }
