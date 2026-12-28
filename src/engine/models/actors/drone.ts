import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { std } from '../primitives'
import { chamfer, mixHex, Sculpt, tinge, tone, tube } from '../sculpt'
import { actorMaterial } from './materials'
import { stocked } from './stock'

const DARK = '#1f2224', STEEL = '#80868a'
/** Дозорный дрон: бронекорпус на четырёх винтах в кожухах, ствол на подвесе, один глаз. */
export const drone = stocked('drone', (color: string, accent: string): ActorModel => {
  const g = new THREE.Group(), armour = actorMaterial('armour'), pivot = new THREE.Group(), body = new Sculpt(), paint = mixHex(color, '#7b7f78', 0.3), mark = mixHex(accent, '#5a4a40', 0.6), side = [1, 0, 0] as const
  g.add(pivot)
  body.add(tube([[0, 0.02, -0.36, 0.06, 0.05], [0, 0.03, -0.26, 0.13, 0.1], [0, 0.03, -0.05, 0.17, 0.13], [0, 0.02, 0.15, 0.155, 0.125], [0, 0, 0.27, 0.105, 0.095], [0, -0.005, 0.3, 0.085, 0.078]], { sides: 18, square: 3.2, side }), (_x, y) => tinge(paint, y > 0.05 ? 1.1 : 0.8))
  body.add(chamfer(0.2, 0.03, 0.3), tinge(mark, 0.8), { at: [0, 0.155, -0.04], turn: [0.03, 0, 0] })
  body.add(chamfer(0.1, 0.035, 0.13), tinge(DARK, 1.2), { at: [0, 0.18, -0.09] })
  for (let i = 0; i < 5; i++) body.add(chamfer(0.17, 0.008, 0.012, 0.003), tinge(DARK, 0.8), { at: [0, 0.055 + i * 0.018 - 0.02, -0.335 + Math.abs(i - 2) * 0.006] })
  // Глаз в глубокой оправе с козырьком.
  body.add(new THREE.CylinderGeometry(0.098, 0.108, 0.06, 22, 1, true).rotateX(Math.PI / 2), tinge(STEEL, 0.55), { at: [0, 0, 0.31] })
  body.add(new THREE.TorusGeometry(0.093, 0.012, 7, 22), tinge(DARK, 1.2), { at: [0, 0, 0.342] })
  body.add(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 20).rotateX(Math.PI / 2), tinge(DARK, 0.5), { at: [0, 0, 0.3] })
  body.add(chamfer(0.2, 0.014, 0.09, 0.005), tinge(paint, 0.7), { at: [0, 0.108, 0.335], turn: [0.14, 0, 0] })
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const cx = x * 0.37, cz = z * 0.245 - 0.03
    body.add(tube([[x * 0.13, 0.05, z * 0.11 - 0.03, 0.03, 0.02], [x * 0.25, 0.065, cz * 0.75, 0.024, 0.016], [cx * 0.93, 0.03, cz, 0.022, 0.014]], { sides: 8 }), tinge(paint, 0.75))
    // Кожух: снаружи скруглённый обод, внутри втулка, стойки и лопасти.
    body.add(tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [cx + Math.cos(a) * 0.158, 0.03, cz + Math.sin(a) * 0.158, 0.011, 0.034] as const }), { sides: 7, smooth: 2, side, capStart: false, capEnd: false }), tinge(paint, 0.9))
    body.add(new THREE.CylinderGeometry(0.026, 0.032, 0.06, 12), tinge(DARK, 1.1), { at: [cx, 0.025, cz] })
    for (let i = 0; i < 3; i++) body.add(chamfer(0.3, 0.008, 0.012, 0.002), tinge(DARK, 0.9), { at: [cx, 0.002, cz], turn: [0, (i * Math.PI) / 3 + 0.3, 0] })
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; body.add(new THREE.BoxGeometry(0.115, 0.003, 0.034), tinge(STEEL, 0.45), { at: [cx + Math.cos(a) * 0.08, 0.05, cz + Math.sin(a) * 0.08], turn: [0.35, -a, 0] }) }
  }
  // Подвес со стволом и коробом.
  body.add(chamfer(0.06, 0.09, 0.1), tinge(DARK, 1.2), { at: [0, -0.13, 0.08] })
  body.add(chamfer(0.09, 0.075, 0.24, 0.014), tinge(paint, 0.65), { at: [0, -0.175, 0.09] })
  body.add(new THREE.CylinderGeometry(0.017, 0.019, 0.27, 12).rotateX(Math.PI / 2), tinge(STEEL, 0.45), { at: [0, -0.17, 0.32] })
  body.add(new THREE.CylinderGeometry(0.026, 0.026, 0.055, 12).rotateX(Math.PI / 2), tinge(DARK, 1), { at: [0, -0.17, 0.44] })
  body.add(new THREE.CylinderGeometry(0.055, 0.055, 0.065, 16).rotateZ(Math.PI / 2), tinge(mark, 0.6), { at: [0.075, -0.175, 0.04] })
  for (const [x, h] of [[-0.09, 0.2], [0.07, 0.13]] as const) body.add(new THREE.CylinderGeometry(0.0025, 0.004, h, 5), tinge(DARK, 1), { at: [x, 0.15 + h / 2, -0.2], turn: [-0.25, 0, x] })
  body.add(chamfer(0.012, 0.11, 0.1, 0.004), tinge(mark, 0.8), { at: [0, 0.12, -0.32], turn: [-0.45, 0, 0] })
  pivot.add(body.mesh(armour, 'body'))
  const lens = new Sculpt()
  lens.add(new THREE.SphereGeometry(0.066, 16, 8, 0, Math.PI * 2, 0, 1.35).rotateX(Math.PI / 2).scale(1, 1, 0.55), tone('#fff'), { at: [0, 0, 0.303] })
  const eye = lens.mesh(std(accent, { e: accent, ei: 2.4 }), 'eye')
  pivot.add(eye)
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, -0.17, 0.48)
  pivot.add(muzzle)
  return { group: g, legs: [], arms: [], pivot, eye, muzzle, height: 0.7, kind: 'drone' }
})
