import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { std } from '../primitives'
import { chamfer, mixHex, Sculpt, tinge, tone, tube } from '../sculpt'
import { actorMaterial } from './materials'
import { stocked } from './stock'

const DARK = '#1e2123', STEEL = '#7f868a', BRASS = '#92783f'
const rod = (top: number, bottom: number, h: number, sides = 14) => new THREE.CylinderGeometry(top, bottom, h, sides)
/** Автоматическая турель: четыре опоры на болтах, поворотный стол, спарка под бронещитом, короб с лентой. */
export const turret = stocked('turret', (color: string, accent: string): ActorModel => {
  const g = new THREE.Group(), armour = actorMaterial('armour'), base = new Sculpt(), paint = mixHex(color, '#7d8074', 0.32), mark = mixHex(accent, '#5b4a3e', 0.62)
  base.add(rod(0.3, 0.36, 0.14, 24), tinge(paint, 0.7), { at: [0, 0.17, 0] })
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a)
    base.add(tube([[c * 0.24, 0.2, s * 0.24, 0.058, 0.05], [c * 0.4, 0.15, s * 0.4, 0.046, 0.036], [c * 0.55, 0.03, s * 0.55, 0.044, 0.022]], { sides: 9, square: 3.4 }), tinge(paint, 0.85))
    base.add(chamfer(0.2, 0.03, 0.2, 0.01), tinge(DARK, 1.2), { at: [c * 0.545, 0.017, s * 0.545], turn: [0, -a, 0] })
    for (const [x, z] of [[-0.06, -0.06], [0.06, 0.06], [-0.06, 0.06], [0.06, -0.06]] as const) base.add(rod(0.012, 0.012, 0.018, 6), tinge(STEEL, 0.9), { at: [c * 0.545 + x * c - z * s, 0.04, s * 0.545 + x * s + z * c] })
  }
  // Колонна: кожух привода, гофра, поворотный венец с зубьями.
  base.add(rod(0.175, 0.22, 0.34, 20), tinge(paint, 0.95), { at: [0, 0.4, 0] })
  base.add(rod(0.183, 0.183, 0.05, 20), tinge(mark, 0.75), { at: [0, 0.5, 0] })
  for (let i = 0; i < 4; i++) base.add(rod(0.135 + (i % 2) * 0.014, 0.135 + (i % 2) * 0.014, 0.034, 18), tinge(DARK, 0.9 + (i % 2) * 0.4), { at: [0, 0.59 + i * 0.034, 0] })
  base.add(rod(0.235, 0.235, 0.05, 26), tinge(STEEL, 0.5), { at: [0, 0.745, 0] })
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; base.add(new THREE.BoxGeometry(0.022, 0.036, 0.03), tinge(STEEL, 0.62), { at: [Math.cos(a) * 0.243, 0.745, Math.sin(a) * 0.243], turn: [0, -a, 0] }) }
  base.add(chamfer(0.2, 0.24, 0.13), tinge(paint, 0.72), { at: [0, 0.4, -0.25] })
  base.add(chamfer(0.14, 0.16, 0.02, 0.006), tinge(paint, 1.1), { at: [0, 0.41, -0.318] })
  base.add(tube([[0.08, 0.3, -0.3, 0.014], [0.16, 0.12, -0.38, 0.014], [0.1, 0.02, -0.5, 0.014], [-0.05, 0.014, -0.62, 0.014]], { sides: 7 }), tinge(DARK, 0.9))
  g.add(base.mesh(armour, 'base'))

  const pivot = new THREE.Group(), head = new Sculpt()
  pivot.position.y = 1.1
  g.add(pivot)
  // Вилка держит спарку за цапфы.
  head.add(chamfer(0.52, 0.06, 0.26), tinge(paint, 0.8), { at: [0, -0.3, -0.02] })
  for (const s of [-1, 1]) {
    head.add(chamfer(0.05, 0.36, 0.2, 0.014), tinge(paint, 0.95), { at: [s * 0.255, -0.15, -0.02] })
    head.add(rod(0.07, 0.07, 0.07, 18).rotateZ(Math.PI / 2), tinge(STEEL, 0.6), { at: [s * 0.262, -0.01, -0.02] })
    head.add(rod(0.012, 0.012, 0.09, 6).rotateZ(Math.PI / 2), tinge(STEEL, 1.1), { at: [s * 0.27, -0.01, -0.02] })
    // Ствол: ствольная коробка, перфорированный кожух, дульный тормоз.
    head.add(chamfer(0.1, 0.13, 0.46, 0.014), tinge(DARK, 1.35), { at: [s * 0.12, 0, 0.02] })
    head.add(rod(0.036, 0.04, 0.34, 14).rotateX(Math.PI / 2), tinge(STEEL, 0.42), { at: [s * 0.12, 0.005, 0.42] })
    for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + (i % 2) * 0.5; head.add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 6), tone('#050505'), { at: [s * 0.12 + Math.cos(a) * 0.0385, 0.005 + Math.sin(a) * 0.0385, 0.3 + i * 0.055], turn: [0, 0, a - Math.PI / 2] }) }
    head.add(rod(0.02, 0.022, 0.42, 12).rotateX(Math.PI / 2), tinge(STEEL, 0.5), { at: [s * 0.12, 0.005, 0.74] })
    head.add(rod(0.033, 0.033, 0.09, 12).rotateX(Math.PI / 2), tinge(DARK, 1.1), { at: [s * 0.12, 0.005, 0.95] })
    head.add(new THREE.CircleGeometry(0.018, 12), tone('#030303'), { at: [s * 0.12, 0.005, 0.996] })
    // Бронещит скошен к бортам.
    head.add(chamfer(0.23, 0.4, 0.022, 0.008), (_x, y) => tinge(paint, 1 + y * 0.4), { at: [s * 0.255, 0.05, 0.2], turn: [-0.12, s * 0.42, 0] })
    head.add(chamfer(0.17, 0.035, 0.026, 0.005), tinge(mark, 0.85), { at: [s * 0.262, 0.2, 0.182], turn: [-0.12, s * 0.42, 0] })
  }
  head.add(chamfer(0.15, 0.19, 0.3, 0.02), tinge(paint, 0.85), { at: [0, 0.16, 0.02] })
  head.add(rod(0.066, 0.074, 0.07, 18).rotateX(Math.PI / 2), tinge(DARK, 1.2), { at: [0, 0.17, 0.19] })
  head.add(chamfer(0.17, 0.016, 0.12, 0.005), tinge(paint, 0.65), { at: [0, 0.258, 0.19], turn: [0.1, 0, 0] })
  // Короб и лента с патронами.
  head.add(chamfer(0.17, 0.25, 0.28, 0.016), tinge(mark, 0.62), { at: [0.38, -0.12, -0.06] })
  for (let i = 0; i < 9; i++) { const t = i / 8; head.add(rod(0.0085, 0.0085, 0.085, 7).rotateX(Math.PI / 2), tinge(BRASS, 1), { at: [0.36 - t * 0.19, 0.03 + Math.sin(t * Math.PI) * 0.06, -0.02], turn: [0, 0, t] }) }
  head.add(chamfer(0.3, 0.2, 0.18, 0.02), tinge(paint, 0.75), { at: [0, 0.02, -0.3] })
  for (let i = 0; i < 5; i++) head.add(chamfer(0.24, 0.012, 0.014, 0.003), tinge(DARK, 0.8), { at: [0, -0.04 + i * 0.03, -0.394] })
  head.add(rod(0.003, 0.005, 0.42, 5), tinge(DARK, 1), { at: [-0.12, 0.32, -0.32], turn: [-0.12, 0, 0.06] })
  pivot.add(head.mesh(armour, 'gun'))
  const lens = new Sculpt()
  lens.add(new THREE.SphereGeometry(0.05, 14, 7, 0, Math.PI * 2, 0, 1.4).rotateX(Math.PI / 2).scale(1, 1, 0.5), tone('#fff'), { at: [0, 0.17, 0.214] })
  const eye = lens.mesh(std(accent, { e: accent, ei: 2.4 }), 'eye')
  pivot.add(eye)
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, 0, 1.0)
  pivot.add(muzzle)
  return { group: g, legs: [], arms: [], pivot, eye, muzzle, height: 1.4, kind: 'turret' }
})
