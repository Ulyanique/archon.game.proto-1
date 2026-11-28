import { bus } from '../../game/logic'
import { G } from '../../game/store'
import { reload } from './weapons'

export const Input = {
  keys: new Set<string>(),
  mouse: new Set<number>(),
  dx: 0,
  dy: 0,
  wheel: 0,
  pad: { mx: 0, mz: 0, lx: 0, ly: 0, fire: false, aim: false, jump: false, sprint: false, crouch: false },
}

export const bind = (a: string) => G().settings.bindings[a]

export const down = (a: string) => Input.keys.has(bind(a))

export function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []
  const p = pads.find((x) => x && x.connected)
  const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v)
  const I = Input.pad
  if (!p) {
    I.mx = I.mz = I.lx = I.ly = 0
    I.fire = I.aim = I.jump = I.sprint = I.crouch = false
    return
  }
  I.mx = dz(p.axes[0])
  I.mz = dz(p.axes[1])
  I.lx = dz(p.axes[2])
  I.ly = dz(p.axes[3])
  const prevFire = I.fire
  I.fire = (p.buttons[7]?.value ?? 0) > 0.4
  I.aim = (p.buttons[6]?.value ?? 0) > 0.4
  I.jump = !!p.buttons[0]?.pressed
  I.crouch = !!p.buttons[1]?.pressed
  I.sprint = !!p.buttons[10]?.pressed
  if (I.fire && !prevFire) gpEdge.fire = true
  if (p.buttons[2]?.pressed) {
    if (!gpEdge.use) {
      gpEdge.use = true
      bus.emit('usePressed')
    }
  } else gpEdge.use = false
  if (p.buttons[3]?.pressed) {
    if (!gpEdge.rel) {
      gpEdge.rel = true
      reload()
    }
  } else gpEdge.rel = false
}

export const gpEdge = { fire: false, use: false, rel: false }
