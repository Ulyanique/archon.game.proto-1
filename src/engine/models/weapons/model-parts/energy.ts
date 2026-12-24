import * as THREE from 'three'
import { bx, std } from '../../primitives'
import { barProfile, pin, sideProfile, turned } from '../profile'
import type { WeaponModelContext } from './context'
import { gripAndTrigger } from './long-gun'

/** Плазменный излучатель: светящийся стержень в клетке из рёбер, катушки вокруг ствола, кабель к батарее. */
export function buildEnergy(ctx: WeaponModelContext) {
  const { add, body, dark, steel, muzzle } = ctx, glow = std('#1c5a37', { e: '#2bd877', ei: 0.9 })
  add(sideProfile(body, [[-0.085, 0.03, 0.012], [-0.1, -0.02, 0.014], [-0.06, -0.045, 0.01], [0.21, -0.045, 0.012], [0.238, -0.01, 0.012], [0.238, 0.028, 0.008], [0.19, 0.036, 0.01], [0.19, 0.05, 0.006], [-0.05, 0.05, 0.02]], 0.07, { bevel: 0.007 }))
  // Стержень виден в щели между рёбрами охлаждения.
  add(turned(glow, [[0.03, 0], [0.03, 0.0165], [-0.185, 0.0165], [-0.185, 0]], 0.062, 0, 16))
  for (let i = 0; i < 9; i++) add(barProfile(dark, [[-0.026, 0.044, 0.003], [0.026, 0.044, 0.003], [0.0225, 0.079, 0.012], [0.0105, 0.087, 0.006], [-0.0105, 0.087, 0.006], [-0.0225, 0.079, 0.012]], 0.034 - i * 0.0262, 0.023 - i * 0.0262, 0.0012))
  add(turned(steel, [[-0.225, 0.029], [-0.236, 0.029], [-0.24, 0.0165], [-0.312, 0.0135], [-0.318, 0.019], [-0.33, 0.017], [-0.33, 0.009], [-0.315, 0.008]], 0.005, 0, 20))
  for (const z of [-0.252, -0.27, -0.288]) add(turned(steel, [[z + 0.005, 0.017], [z + 0.004, 0.0255], [z - 0.004, 0.0255], [z - 0.005, 0.017]], 0.005, 0, 20))
  const lens = add(new THREE.Mesh(new THREE.CircleGeometry(0.0095, 16), glow))
  lens.rotation.y = Math.PI
  lens.position.set(0, 0.005, -0.3165)
  // Батарея под стволом, кабель и указатель заряда на левой щеке.
  add(sideProfile(dark, [[0.105, -0.04], [0.212, -0.04], [0.206, -0.086, 0.01], [0.112, -0.086, 0.01]], 0.05, { bevel: 0.005 }))
  add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.024, -0.07, -0.19), new THREE.Vector3(-0.043, -0.055, -0.225), new THREE.Vector3(-0.036, -0.018, -0.245), new THREE.Vector3(-0.014, 0, -0.246)]), 14, 0.0042, 7), dark))
  add(bx(dark, 0.0016, 0.02, 0.07, -0.0352, 0.012, -0.12))
  for (let i = 0; i < 4; i++) add(bx(glow, 0.0016, 0.011, 0.011, -0.0361, 0.012, -0.096 - i * 0.016))
  for (const [y, z] of [[0.03, 0.05], [-0.03, -0.09], [0.03, -0.215]] as const) add(pin(steel, 0.004, 0.0715, y, z))
  gripAndTrigger(ctx)
  muzzle.position.set(0, 0.005, -0.332)
}
