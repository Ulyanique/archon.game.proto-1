import * as THREE from 'three'
import { type ActorModel } from '../actor-types'
import { sp, std } from '../primitives'
import { bevelBox } from '../weapons/bevel-box'

/** Роевик: низкий многолапый зверь с биолюминесцентным брюхом. */
export function swarmBeast(color: string, accent: string, scale = 1): ActorModel {
  const g = new THREE.Group()
  const b = std(color, { r: 0.85 }),
    a = std(accent, { e: accent, ei: 1.6 })
  // Обтекаемый панцирь и светящееся брюхо
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), b)
  shell.scale.set(0.95, 0.45, 1.1)
  shell.position.set(0, 0.42, 0)
  g.add(shell)
  g.add(bevelBox(a, 0.4, 0.06, 0.5, 0, 0.3, 0.04))
  for (let i = 0; i < 3; i++) g.add(sp(a, 0.065, 0, 0.54, 0.14 - i * 0.18))
  const legs: THREE.Object3D[] = []
  // шесть лап: по три с каждой стороны, разнесены по фалангам
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Group()
      p.position.set(side * 0.28, 0.36, 0.24 - i * 0.24)
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.022, 0.42, 8), b)
      leg.position.set(side * 0.14, -0.2, 0)
      leg.rotation.z = side * 0.28
      p.add(leg)
      g.add(p)
      legs.push(p)
    }
  const muzzle = new THREE.Object3D()
  muzzle.position.set(0, 0.42, 0.4)
  g.add(muzzle)
  g.scale.setScalar(scale)
  return { group: g, legs, arms: [], muzzle, height: 0.62 * scale, kind: 'beast' }
}
