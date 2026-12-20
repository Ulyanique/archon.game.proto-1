import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { bx, std } from '../primitives'
import { bevelBox } from '../weapons/bevel-box'

export function hound(color: string, accent: string, scale = 1): ActorModel {
  const g = new THREE.Group()
  const b = std(color, { r: 0.9 }),
    a = std(accent, { e: accent, ei: 1.8 })
  // Туловище и голова
  g.add(bevelBox(b, 0.42, 0.4, 1.0, 0, 0.65, 0))
  g.add(bevelBox(b, 0.3, 0.28, 0.36, 0, 0.82, 0.62))
  g.add(bx(a, 0.22, 0.05, 0.04, 0, 0.86, 0.81))
  // Конический хвост и спинной гребень
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.7, 8), b)
  tail.rotation.x = Math.PI / 2 - 0.15
  tail.position.set(0, 0.72, -0.75)
  g.add(tail)
  g.add(bevelBox(std('#556650'), 0.06, 0.26, 0.5, 0, 0.9, 0.0))
  const legs: THREE.Object3D[] = []
  for (const [x, z] of [
    [-0.18, 0.35],
    [0.18, 0.35],
    [-0.18, -0.35],
    [0.18, -0.35],
  ]) {
    const p = new THREE.Group()
    p.position.set(x, 0.55, z)
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.55, 8), b)
    leg.position.set(0, -0.27, 0)
    p.add(leg)
    g.add(p)
    legs.push(p)
  }
  const muzzle = new THREE.Object3D()
  g.add(muzzle)
  g.scale.setScalar(scale)
  return { group: g, legs, arms: [], muzzle, height: 1.0 * scale, kind: 'beast' }
}
