import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { bx, sp, std } from '../primitives'

export function drone(color: string, accent: string): ActorModel {
  const g = new THREE.Group()
  const b = std(color, { r: 0.4, m: 0.8 }),
    a = std(accent, { e: accent, ei: 2.4 })
  const pivot = new THREE.Group()
  g.add(pivot)
  pivot.add(sp(b, 0.34))
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 6, 20), b)
  ring.rotation.x = Math.PI / 2
  pivot.add(ring)
  const eye = sp(a, 0.12, 0, 0, 0.3)
  pivot.add(eye)
  pivot.add(bx(b, 0.1, 0.1, 0.5, 0.34, 0, 0))
  pivot.add(bx(b, 0.1, 0.1, 0.5, -0.34, 0, 0))
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, -0.1, 0.4)
  pivot.add(muzzle)
  return { group: g, legs: [], arms: [], pivot, eye: eye as THREE.Mesh, muzzle, height: 0.7, kind: 'drone' }
}
