import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { bx, cy, std } from '../primitives'

export function turret(color: string, accent: string): ActorModel {
  const g = new THREE.Group()
  const b = std(color, { r: 0.5, m: 0.8 }),
    a = std(accent, { e: accent, ei: 2.4 })
  g.add(bx(b, 0.9, 0.5, 0.9, 0, 0.25, 0))
  g.add(cy(b, 0.3, 0.5, 0, 0.7, 0))
  const pivot = new THREE.Group()
  pivot.position.y = 1.1
  g.add(pivot)
  pivot.add(bx(b, 0.55, 0.38, 0.6))
  const barrel = bx(std('#15171a', { m: 0.8 }), 0.09, 0.09, 0.8, 0.12, 0, 0.6)
  pivot.add(barrel)
  pivot.add(bx(std('#15171a', { m: 0.8 }), 0.09, 0.09, 0.8, -0.12, 0, 0.6))
  const eye = bx(a, 0.2, 0.1, 0.05, 0, 0.1, 0.31)
  pivot.add(eye)
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, 0, 1.0)
  pivot.add(muzzle)
  return { group: g, legs: [], arms: [], pivot, eye: eye as THREE.Mesh, muzzle, height: 1.4, kind: 'turret' }
}
