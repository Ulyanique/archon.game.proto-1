import * as THREE from 'three'
import { bx, std } from '../../primitives'
import { barProfile, pin, sideProfile, turned } from '../profile'
import type { WeaponModelContext } from './context'
import { gripAndTrigger, stock } from './long-gun'

/** Продольно-скользящая винтовка с глушителем: ложа, оптика на двух кольцах, сложенные сошки. */
export function buildSniper(ctx: WeaponModelContext) {
  const { add, body, steel, dark, wood, muzzle } = ctx, SCOPE = 0.098
  add(sideProfile(body, [[-0.13, 0.012, 0.01], [-0.13, -0.038, 0.006], [0.14, -0.045, 0.004], [0.52, -0.043, 0.012], [0.535, -0.01, 0.014], [0.2, 0.014, 0.006]], 0.052, { bevel: 0.007 }))
  add(turned(steel, [[0.1, 0], [0.1, 0.018], [-0.215, 0.021], [-0.22, 0.0165], [-0.56, 0.0125], [-0.56, 0]], 0.03, 0, 18))
  // Глушитель с насечкой у резьбы.
  add(turned(dark, [[-0.535, 0], [-0.535, 0.0205], [-0.548, 0.0225], [-0.73, 0.0225], [-0.746, 0.019], [-0.75, 0.009], [-0.735, 0.0075]], 0.03, 0, 20))
  for (let i = 0; i < 3; i++) add(turned(steel, [[-0.556 - i * 0.008, 0.0228], [-0.559 - i * 0.008, 0.0232], [-0.562 - i * 0.008, 0.0228]], 0.03, 0, 20))
  // Затвор: рукоять с шаром, окно, магазин.
  add(bx(dark, 0.022, 0.012, 0.072, 0.0125, 0.0445, -0.08))
  const lever = add(new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.005, 0.052, 10), steel))
  lever.position.set(0.041, 0.017, 0.052)
  lever.rotation.z = 0.9
  const knob = add(new THREE.Mesh(new THREE.SphereGeometry(0.0095, 12, 9), dark))
  knob.position.set(0.062, 0.001, 0.052)
  add(sideProfile(dark, [[0.105, -0.036], [0.178, -0.036], [0.174, -0.098, 0.005], [0.107, -0.1, 0.005]], 0.036, { bevel: 0.0025 }))
  // Оптика: окуляр, труба, барабанчики, объектив с блендой; линзы утоплены.
  add(turned(dark, [[0.075, 0.017], [0.075, 0.0215], [0.03, 0.0205], [0.012, 0.0148], [-0.2, 0.0148], [-0.235, 0.0245], [-0.3, 0.0245], [-0.3, 0.0215], [-0.285, 0.021]], SCOPE, 0, 20))
  const glass = std('#38524f', { r: 0.1, m: 0.55 })
  for (const [z, radius, turn] of [[0.068, 0.0175, 0], [-0.29, 0.0215, Math.PI]] as const) {
    const lens = add(new THREE.Mesh(new THREE.CircleGeometry(radius, 20), glass))
    lens.position.set(0, SCOPE, z)
    lens.rotation.y = turn
  }
  for (const z of [-0.045, -0.165]) {
    add(barProfile(steel, [[-0.0175, SCOPE - 0.017, 0.006], [0.0175, SCOPE - 0.017, 0.006], [0.0175, SCOPE + 0.017, 0.008], [-0.0175, SCOPE + 0.017, 0.008]], z + 0.008, z - 0.008, 0.0015))
    add(bx(steel, 0.02, 0.038, 0.014, 0, 0.064, z))
  }
  for (const [y, x] of [[SCOPE + 0.0215, 0], [SCOPE, 0.0215]] as const) {
    const drum = add(new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0105, 0.017, 16), dark))
    drum.position.set(x, y, -0.105)
    if (x) drum.rotation.z = -Math.PI / 2
  }
  // Сошки сложены вперёд вдоль ложи.
  for (const side of [-1, 1]) add(turned(steel, [[-0.4, 0], [-0.4, 0.0055], [-0.6, 0.0048], [-0.605, 0.0075], [-0.62, 0.0075], [-0.62, 0]], -0.05, side * 0.021, 10))
  add(bx(steel, 0.056, 0.014, 0.024, 0, -0.045, -0.405))
  for (const [y, z] of [[-0.026, 0.06], [-0.026, -0.11]] as const) add(pin(steel, 0.0045, 0.0535, y, z))
  gripAndTrigger(ctx, wood)
  stock(ctx, wood, { from: 0.115, end: 0.43, top: 0.022, drop: 0.012, heel: 0.12, width: 0.046 })
  add(sideProfile(dark, [[-0.235, 0.012], [-0.4, 0.004], [-0.4, 0.026, 0.008], [-0.25, 0.034, 0.012]], 0.036, { bevel: 0.005 }))
  muzzle.position.set(0, 0.03, -0.752)
}
