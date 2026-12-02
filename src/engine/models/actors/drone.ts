import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { sp, std } from '../primitives'

export function drone(color: string, accent: string): ActorModel {
  const g = new THREE.Group()
  const b = std(color, { r: 0.4, m: 0.8 }),
    a = std(accent, { e: accent, ei: 2.4 })
  const pivot = new THREE.Group()
  g.add(pivot)
  pivot.add(sp(b, 0.34))
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 8, 24), b)
  ring.rotation.x = Math.PI / 2
  pivot.add(ring)
  const eye = sp(a, 0.12, 0, 0, 0.3)
  pivot.add(eye)
  for (const x of [-0.34, 0.34]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.5, 10), b)
    pod.rotation.x = Math.PI / 2
    pod.position.set(x, 0, 0)
    pivot.add(pod)
  }
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, -0.1, 0.4)
  pivot.add(muzzle)
  return { group: g, legs: [], arms: [], pivot, eye: eye as THREE.Mesh, muzzle, height: 0.7, kind: 'drone' }
}
