import { bus } from '../../game/logic'
import { G } from '../../game/store'
import { reload } from './weapons'

export const Input = {
  keys: new Set<string>(),
  mouse: new Set<number>(),
  dx: 0,
  dy: 0,
  wheel: 0,
  pad: { mx: 0, mz: 0, lx: 0, ly: 0, fire: false, aim: false, jump: false, sprint: false, crouch: false, leanLeft: false, leanRight: false },
  touch: { mx: 0, mz: 0, fire: false, aim: false, jump: false, sprint: false, crouch: false },
}

export function resetTouchInput() {
  const T = Input.touch
  T.mx = T.mz = 0
  T.fire = T.aim = T.jump = T.sprint = T.crouch = false
}

export const bind = (a: string) => G().settings.bindings[a]

export const down = (a: string) => Input.keys.has(bind(a))

const clampAxis = (v: number) => Math.max(-1, Math.min(1, v))

export function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : []
  const p = pads.find((x) => x && x.connected)
  const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v)
  const I = Input.pad
  const T = Input.touch
  if (!p) {
    I.mx = clampAxis(T.mx)
    I.mz = clampAxis(T.mz)
    I.lx = I.ly = 0
    I.fire = T.fire
    I.aim = T.aim
    I.jump = T.jump
    I.sprint = T.sprint
    I.crouch = T.crouch
    I.leanLeft = I.leanRight = false
    return
  }
  const prevFire = I.fire
  const padFire = (p.buttons[7]?.value ?? 0) > 0.4
  I.mx = clampAxis(dz(p.axes[0]) + T.mx)
  I.mz = clampAxis(dz(p.axes[1]) + T.mz)
  I.lx = dz(p.axes[2])
  I.ly = dz(p.axes[3])
  I.fire = padFire || T.fire
  I.aim = (p.buttons[6]?.value ?? 0) > 0.4 || T.aim
  I.jump = !!p.buttons[0]?.pressed || T.jump
  I.crouch = !!p.buttons[1]?.pressed || T.crouch
  I.leanLeft = !!p.buttons[14]?.pressed
  I.leanRight = !!p.buttons[15]?.pressed
  I.sprint = !!p.buttons[10]?.pressed || T.sprint
  if (padFire && !prevFire) gpEdge.fire = true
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
