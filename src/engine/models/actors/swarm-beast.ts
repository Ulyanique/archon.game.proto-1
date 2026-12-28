import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { std } from '../primitives'
import { blend, mixHex, Sculpt, tinge, tone, tube } from '../sculpt'
import { actorMaterial } from './materials'
import { stocked } from './stock'

/** Роевик: низкий шестиногий зверь под составным панцирем, брюхо светится сквозь щели между пластинами. */
export const swarmBeast = stocked('swarm', (color: string, accent: string, scale: number = 1): ActorModel => {
  const g = new THREE.Group(), hide = actorMaterial('hide'), glow = std(accent, { e: accent, ei: 1.6 }), shell = mixHex(color, '#4a3c2c', 0.4), limb = mixHex(shell, '#1d1814', 0.4), side = [1, 0, 0] as const
  const body = new Sculpt()
  body.add(tube([[0, 0.36, -0.44, 0.05, 0.035], [0, 0.35, -0.3, 0.19, 0.1], [0, 0.35, -0.05, 0.235, 0.125], [0, 0.36, 0.18, 0.2, 0.115], [0, 0.37, 0.32, 0.12, 0.08]], { sides: 14, side }), tinge(limb, 0.9))
  // Пластины перекрывают друг друга, как черепица: задний край приподнят и темнее.
  for (const [z, w, h, l, lift] of [[0.22, 0.225, 0.155, 0.2, 0.36], [0.04, 0.285, 0.195, 0.21, 0.345], [-0.15, 0.275, 0.18, 0.21, 0.34], [-0.33, 0.2, 0.13, 0.19, 0.335]] as const) {
    const plate = new THREE.SphereGeometry(1, 20, 9, 0, Math.PI * 2, 0, Math.PI * 0.52), at = plate.getAttribute('position')
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), rim = Math.max(0, 1 - y * 3), ridge = 1 + Math.exp(-((x / 0.09) ** 2)) * 0.13 + Math.cos(x * 13) * 0.022; at.setXYZ(i, x * w * (1 + rim * 0.05), y * h * ridge, at.getZ(i) * l) }
    plate.computeVertexNormals()
    body.add(plate, (x, y, dz) => blend(tinge(shell, 0.72 + y * 3 + 0.12 * Math.sin(x * 90 + dz * 40)), tinge(limb, 0.55), Math.max(0, -dz / l - 0.55) * 1.6), { at: [0, lift, z], turn: [0.13, 0, 0] })
    for (const s of [-1, 1]) body.add(new THREE.ConeGeometry(0.018, 0.085, 5).rotateZ(s * -1.75), (px) => tinge('#9a8a68', 0.6 + Math.abs(px) * 6), { at: [s * w * 0.98, lift + 0.028, z - 0.035], turn: [0, s * 0.45, 0] })
  }
  // Голова под щитком, жвалы и щупики.
  body.add(tube([[0, 0.36, 0.33, 0.1, 0.07], [0, 0.35, 0.42, 0.105, 0.066], [0, 0.325, 0.5, 0.066, 0.04], [0, 0.31, 0.53, 0.022, 0.016]], { sides: 13, side, square: 2.4 }), (_x, y) => tinge(shell, 0.55 + Math.max(0, y - 0.3) * 4))
  for (const s of [-1, 1]) {
    body.add(tube([[s * 0.06, 0.315, 0.47, 0.022, 0.017], [s * 0.1, 0.295, 0.54, 0.019, 0.014], [s * 0.078, 0.285, 0.62, 0.0125, 0.01], [s * 0.02, 0.28, 0.655, 0.002]], { sides: 7 }), (_x, _y, z) => blend(tone(limb), tone('#a08a60'), Math.max(0, (z - 0.55) * 8)))
    body.add(tube([[s * 0.05, 0.4, 0.46, 0.008], [s * 0.12, 0.47, 0.57, 0.005], [s * 0.17, 0.44, 0.72, 0.002]], { sides: 5 }), tinge(limb, 1.1))
  }
  g.add(body.mesh(hide, 'body'))
  const lights = new Sculpt(), white = tone('#fff')
  lights.add(new THREE.SphereGeometry(1, 14, 8).scale(0.165, 0.06, 0.25), white, { at: [0, 0.262, -0.06] })
  for (const s of [-1, 1]) {
    for (const [x, y, z, r] of [[0.052, 0.385, 0.475, 0.0135], [0.077, 0.375, 0.455, 0.01], [0.03, 0.372, 0.503, 0.008]] as const) lights.add(new THREE.SphereGeometry(r, 7, 5), white, { at: [s * x, y, z] })
    for (const z of [0.12, -0.065, -0.25]) lights.add(tube([[s * 0.07, 0.505, z, 0.006], [s * 0.16, 0.46, z + 0.012, 0.008], [s * 0.22, 0.385, z + 0.02, 0.005]], { sides: 5, smooth: 2 }), white)
  }
  g.add(lights.mesh(glow, 'glow'))
  const legs: THREE.Object3D[] = []
  // шесть лап: по три с каждой стороны, разнесены по фалангам
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const hip = new THREE.Group(), leg = new Sculpt(), lean = (1 - i) * 0.12
    hip.position.set(s * 0.18, 0.33, 0.2 - i * 0.2)
    leg.add(tube([[0, 0, 0, 0.034, 0.03], [s * 0.08, 0.045, lean * 0.3, 0.03, 0.027], [s * 0.18, 0.09, lean * 0.7, 0.023, 0.022], [s * 0.225, 0.07, lean, 0.027, 0.026], [s * 0.255, -0.03, lean * 1.25, 0.019, 0.018], [s * 0.29, -0.19, lean * 1.6, 0.0125], [s * 0.315, -0.325, lean * 1.9, 0.0025]], { sides: 8, smooth: 2 }), (x, y) => tinge(limb, 1.15 - Math.max(0, -y) * 1.6 + 0.2 * Math.sin(x * 60 + y * 30)))
    for (const [x, y, k] of [[0.2, 0.105, 0.95], [0.262, -0.05, 1.3], [0.282, -0.14, 1.5]] as const) leg.add(new THREE.ConeGeometry(0.007, 0.045, 4).rotateZ(s * -1.1), tinge('#8d7c5a', 0.9), { at: [s * (x + 0.016), y + 0.008, lean * k] })
    hip.add(leg.mesh(hide, 'leg'))
    g.add(hip)
    legs.push(hip)
  }
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, 0.32, 0.6)
  g.add(muzzle)
  g.scale.setScalar(scale)
  return { group: g, legs, arms: [], muzzle, height: 0.62 * scale, kind: 'beast' }
})
