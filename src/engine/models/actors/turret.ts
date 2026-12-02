import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { cy, std } from '../primitives'
import { bevelBox } from '../weapons/bevel-box'

export function turret(color: string, accent: string): ActorModel {
  const g = new THREE.Group()
  const b = std(color, { r: 0.5, m: 0.8 }),
    a = std(accent, { e: accent, ei: 2.4 }),
    gun = std('#15171a', { m: 0.8 })
  g.add(bevelBox(b, 0.9, 0.5, 0.9, 0, 0.25, 0))
  g.add(cy(b, 0.3, 0.5, 0, 0.7, 0))
  const pivot = new THREE.Group()
  pivot.position.y = 1.1
  g.add(pivot)
  pivot.add(bevelBox(b, 0.55, 0.38, 0.6, 0, 0, 0))
  for (const x of [-0.12, 0.12]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.8, 12), gun)
    barrel.rotation.x = Math.PI / 2
    barrel.position.set(x, 0, 0.6)
    pivot.add(barrel)
  }
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), a)
  eye.rotation.x = Math.PI / 2
  eye.position.set(0, 0.1, 0.31)
  pivot.add(eye)
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, 0, 1.0)
  pivot.add(muzzle)
  return { group: g, legs: [], arms: [], pivot, eye, muzzle, height: 1.4, kind: 'turret' }
}
