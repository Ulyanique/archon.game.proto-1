import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { std } from '../primitives'
import { blend, mixHex, Sculpt, tinge, tone, tube, type Tone } from '../sculpt'
import { actorMaterial } from './materials'
import { stocked } from './stock'

const BONE = '#a89a7c', CLAW = '#26211c', FLESH = '#6d4138'
/** Гончая пустошей: поджарый зверь с выступившими рёбрами и костяным гребнем. Шерсть вылезла, глаза и язвы светятся. */
export const hound = stocked('hound', (color: string, accent: string, scale: number = 1): ActorModel => {
  const g = new THREE.Group(), hide = actorMaterial('hide'), glow = std(accent, { e: accent, ei: 1.8 }), coat = mixHex(color, '#6b6052', 0.35), belly = mixHex(coat, FLESH, 0.35)
  const skin = (x: number, y: number, z: number): Tone => {
    const ribs = Math.exp(-(((z - 0.2) / 0.2) ** 2)) * Math.exp(-(((y - 0.66) / 0.12) ** 2)) * Math.min(1, Math.abs(x) * 9)
    return blend(blend(tinge(belly, 0.8), tinge(coat, 0.95), Math.min(1, Math.max(0, (y - 0.5) / 0.22))), tinge(coat, 0.5), ribs * (0.5 + 0.5 * Math.sin(z * 105)) * 0.75)
  }
  const body = new Sculpt(), side = [1, 0, 0] as const
  body.add(tube([[0, 0.74, -0.5, 0.04, 0.05], [0, 0.72, -0.43, 0.115, 0.125], [0, 0.7, -0.3, 0.138, 0.155], [0, 0.715, -0.14, 0.106, 0.115], [0, 0.69, 0.02, 0.118, 0.145], [0, 0.665, 0.2, 0.15, 0.19], [0, 0.7, 0.36, 0.152, 0.185], [0, 0.79, 0.49, 0.108, 0.135], [0, 0.875, 0.59, 0.083, 0.1], [0, 0.93, 0.67, 0.07, 0.08]], { sides: 18, smooth: 4, fold: 0.03, seed: 2, side }), skin)
  // Рёбра: дуги под кожей, а не рисунок на ней.
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = 0.04 + i * 0.056, r = 0.112 + Math.sin((i + 1) * 0.5) * 0.034; body.add(tube([[s * r * 0.55, 0.83 - i * 0.004, z - 0.02, 0.006], [s * r * 1.02, 0.745, z, 0.0085], [s * r * 1.07, 0.655, z + 0.012, 0.0085], [s * r * 0.72, 0.56, z + 0.045, 0.005]], { sides: 6, smooth: 2 }), tinge(coat, 1.12)) }
  // Лопатки и таз.
  for (const s of [-1, 1]) { body.add(new THREE.SphereGeometry(1, 12, 9).scale(0.05, 0.13, 0.095), tinge(coat, 0.95), { at: [s * 0.104, 0.735, 0.33], turn: [0.35, 0, s * -0.12] }); body.add(new THREE.SphereGeometry(1, 12, 9).scale(0.06, 0.105, 0.11), tinge(coat, 0.95), { at: [s * 0.092, 0.71, -0.33], turn: [-0.3, 0, 0] }) }
  // Гребень из позвонков, пробивших кожу.
  for (let i = 0; i < 13; i++) { const t = i / 12, z = -0.42 + t * 0.92, high = 0.03 + Math.sin(t * Math.PI) * 0.062, y = 0.83 + Math.sin(t * 6.4 + 2.2) * 0.012 + (t > 0.78 ? (t - 0.78) * 0.62 : 0); body.add(new THREE.ConeGeometry(0.02, high * 1.7, 5), (_x, h) => tinge(BONE, h > 0 ? 1 : 0.62), { at: [0, y + high * 0.42 - 0.012 - (t > 0.9 ? 0.02 : 0), z], turn: [-0.55, 0, 0] }) }
  // Череп, пасть и рваные уши.
  body.add(tube([[0, 0.92, 0.62, 0.06, 0.068], [0, 0.955, 0.7, 0.083, 0.08], [0, 0.95, 0.77, 0.079, 0.072], [0, 0.92, 0.835, 0.052, 0.049], [0, 0.9, 0.92, 0.042, 0.037], [0, 0.89, 0.985, 0.036, 0.031], [0, 0.887, 1.003, 0.018, 0.016]], { sides: 14, smooth: 3, side }), (_x, y, z) => blend(tinge(coat, 0.92), tone(CLAW), z > 0.985 ? 1 : z > 0.82 && y < 0.9 ? 0.4 : 0))
  body.add(tube([[0, 0.885, 0.73, 0.052, 0.028], [0, 0.848, 0.82, 0.039, 0.019], [0, 0.828, 0.9, 0.031, 0.015], [0, 0.826, 0.955, 0.015, 0.01]], { sides: 10, side }), tinge(coat, 0.7))
  body.add(tube([[0, 0.876, 0.76, 0.034, 0.012], [0, 0.856, 0.85, 0.027, 0.008], [0, 0.845, 0.935, 0.012, 0.005]], { sides: 8, side }), tinge(FLESH, 0.9))
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const long = i === 3 ? 0.036 : 0.02; body.add(new THREE.ConeGeometry(0.0058, long, 5).rotateX(Math.PI), tinge('#cfc4a4', 0.85), { at: [s * (0.043 - i * 0.0035), 0.878 - long * 0.3, 0.85 + i * 0.03] }); if (i < 4) body.add(new THREE.ConeGeometry(0.005, 0.018, 5), tinge('#cfc4a4', 0.7), { at: [s * (0.034 - i * 0.004), 0.855 - i * 0.004, 0.84 + i * 0.027] }) }
    body.add(tube([[s * 0.046, 0.985, 0.69, 0.034, 0.02], [s * 0.066, 1.035, 0.672, 0.031, 0.011], [s * 0.09, 1.08, 0.625, 0.018, 0.006], [s * 0.098, 1.1, 0.585, 0.003, 0.002]], { sides: 8, smooth: 2 }), tinge(coat, 0.72))
  }
  body.add(tube([[0, 0.75, -0.47, 0.034], [0, 0.77, -0.62, 0.024], [0, 0.73, -0.8, 0.018], [0, 0.64, -0.96, 0.012], [0, 0.6, -1.07, 0.004]], { sides: 7 }), (_x, _y, z) => tinge(belly, 0.95 - 0.25 * Math.abs(Math.sin(z * 60))))
  g.add(body.mesh(hide, 'body'))
  const lights = new Sculpt()
  for (const s of [-1, 1]) {
    lights.add(new THREE.SphereGeometry(0.0135, 8, 6), tone('#fff'), { at: [s * 0.054, 0.966, 0.8] })
    for (const [y, z, r] of [[0.78, -0.2, 0.017], [0.75, -0.13, 0.011], [0.81, 0.42, 0.014], [0.63, -0.36, 0.012]] as const) lights.add(new THREE.SphereGeometry(r, 7, 5), tone('#fff'), { at: [s * (z > 0 ? 0.118 : z < -0.3 ? 0.142 : 0.093), y, z] })
  }
  g.add(lights.mesh(glow, 'glow'))
  const legs = ([[-1, 0.33], [1, 0.33], [-1, -0.35], [1, -0.35]] as const).map(([s, z]) => {
    const leg = new Sculpt(), hip = new THREE.Group(), front = z > 0
    hip.position.set(s * 0.115, 0.62, z)
    leg.add(front
      ? tube([[-s * 0.03, 0.165, 0, 0.012, 0.02], [-s * 0.014, 0.12, 0, 0.034, 0.055], [s * 0.012, -0.03, -0.012, 0.052, 0.068], [s * 0.014, -0.17, -0.045, 0.037, 0.045], [s * 0.012, -0.25, -0.03, 0.03, 0.034], [s * 0.01, -0.42, 0.005, 0.023, 0.026], [s * 0.01, -0.53, 0.012, 0.026, 0.028], [s * 0.01, -0.6, 0.034, 0.024, 0.022]], { sides: 11, fold: 0.04, seed: s })
      : tube([[-s * 0.04, 0.165, 0.0, 0.014, 0.03], [-s * 0.016, 0.11, 0.0, 0.045, 0.082], [s * 0.016, -0.02, 0.018, 0.06, 0.095], [s * 0.018, -0.17, 0.052, 0.041, 0.055], [s * 0.014, -0.28, -0.02, 0.027, 0.034], [s * 0.012, -0.365, -0.098, 0.021, 0.028], [s * 0.01, -0.47, -0.066, 0.021, 0.024], [s * 0.01, -0.6, -0.026, 0.025, 0.024]], { sides: 11, fold: 0.04, seed: s }), (_x, y) => tinge(coat, 0.95 + Math.max(-0.35, (y + 0.1) * 0.75)))
    const foot = front ? 0.045 : -0.015
    leg.add(new THREE.SphereGeometry(1, 10, 7).scale(0.036, 0.025, 0.052), tinge(coat, 0.55), { at: [s * 0.01, -0.597, foot] })
    for (const x of [-0.024, 0, 0.024]) { leg.add(new THREE.SphereGeometry(1, 7, 5).scale(0.0135, 0.0165, 0.027), tinge(coat, 0.6), { at: [s * 0.01 + x, -0.602, foot + 0.05 - Math.abs(x) * 0.35] }); leg.add(new THREE.ConeGeometry(0.0062, 0.034, 5).rotateX(Math.PI / 2 + 0.35), tone(CLAW), { at: [s * 0.01 + x, -0.605, foot + 0.084 - Math.abs(x) * 0.35] }) }
    hip.add(leg.mesh(hide, 'leg'))
    g.add(hip)
    return hip
  })
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, 0.88, 1)
  g.add(muzzle)
  g.scale.setScalar(scale)
  return { group: g, legs, arms: [], muzzle, height: 1.0 * scale, kind: 'beast' }
})
