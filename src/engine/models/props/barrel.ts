import * as THREE from 'three'
import { mat } from '../../materials'
import { BOX, CYL, std } from '../primitives'

export function barrelMesh(kind: string) {
  const material = kind === 'fuel'
    ? std('#c8681a', { r: 0.6, m: 0.6 })
    : kind === 'rad'
      ? std('#a8a020', { r: 0.6, m: 0.6 })
      : mat('rust')
  const m = new THREE.Mesh(CYL, material)
  m.scale.set(0.3, 0.9, 0.3)
  m.castShadow = true
  for (const y of [-0.3, 0.3]) {
    const r = new THREE.Mesh(CYL, std('#1a1a1a', { m: 0.7 }))
    r.scale.set(1.04, 0.07, 1.04)
    r.position.y = y
    m.add(r)
  }
  if (kind === 'rad') {
    const t = new THREE.Mesh(BOX, std('#111'))
    t.scale.set(0.5, 0.35, 1.05)
    t.position.z = 0.2
    m.add(t)
  }
  return m
}
