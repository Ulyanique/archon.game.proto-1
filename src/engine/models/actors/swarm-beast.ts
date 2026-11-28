import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { bx, std } from '../primitives'

/** Роевик: низкий многолапый зверь с биолюминесцентным брюхом. */
export function swarmBeast(color: string, accent: string, scale = 1): ActorModel {
  const g = new THREE.Group()
  const b = std(color, { r: 0.85 }),
    a = std(accent, { e: accent, ei: 1.6 })
  g.add(bx(b, 0.62, 0.3, 0.7, 0, 0.42, 0))
  g.add(bx(a, 0.4, 0.06, 0.5, 0, 0.3, 0.04))
  for (let i = 0; i < 3; i++) g.add(bx(a, 0.1, 0.05, 0.14, 0, 0.5, 0.12 - i * 0.2))
  const legs: THREE.Object3D[] = []
  // шесть лап: по три с каждой стороны, разнесены по фалангам
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Group()
      p.position.set(side * 0.28, 0.36, 0.24 - i * 0.24)
      p.add(bx(b, 0.07, 0.42, 0.08, side * 0.14, -0.2, 0))
      g.add(p)
      legs.push(p)
    }
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, 0.42, 0.4)
  g.add(muzzle)
  g.scale.setScalar(scale)
  return { group: g, legs, arms: [], muzzle, height: 0.62 * scale, kind: 'beast' }
}
