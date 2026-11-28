import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { bx, std } from '../primitives'

export function hound(color: string, accent: string, scale = 1): ActorModel {
  const g = new THREE.Group()
  const b = std(color, { r: 0.9 }),
    a = std(accent, { e: accent, ei: 1.8 })
  g.add(bx(b, 0.42, 0.4, 1.0, 0, 0.65, 0))
  g.add(bx(b, 0.3, 0.28, 0.36, 0, 0.82, 0.62))
  g.add(bx(a, 0.22, 0.05, 0.04, 0, 0.86, 0.81))
  g.add(bx(b, 0.14, 0.14, 0.7, 0, 0.7, -0.75))
  g.add(bx(std('#556650'), 0.06, 0.3, 0.5, 0, 0.9, 0.0))
  const legs: THREE.Object3D[] = []
  for (const [x, z] of [
    [-0.18, 0.35],
    [0.18, 0.35],
    [-0.18, -0.35],
    [0.18, -0.35],
  ]) {
    const p = new THREE.Group()
    p.position.set(x, 0.55, z)
    p.add(bx(b, 0.12, 0.55, 0.14, 0, -0.27, 0))
    g.add(p)
    legs.push(p)
  }
  const muzzle = new THREE.Object3D()
  g.add(muzzle)
  g.scale.setScalar(scale)
  return { group: g, legs, arms: [], muzzle, height: 1.0 * scale, kind: 'beast' }
}
