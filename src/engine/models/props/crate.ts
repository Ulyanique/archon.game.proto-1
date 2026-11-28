import * as THREE from 'three'
import { boxGeo, mat } from '../../materials'
import { BOX, std } from '../primitives'

// ───── предметы мира ─────
export function crateMesh(size = 1, kind = 'rust') {
  const m = new THREE.Mesh(boxGeo(1, 1, 1, 1.2), kind === 'mil' ? mat('green') : mat('rust'))
  m.scale.set(size, size, size)
  m.castShadow = m.receiveShadow = true
  const f = new THREE.Mesh(BOX, std('#2a2a2a', { m: 0.7 }))
  f.scale.set(1.02, 0.08, 1.02)
  m.add(f.clone())
  const f2 = f.clone()
  f2.position.y = 0.46
  m.add(f2)
  const f3 = f.clone()
  f3.position.y = -0.46
  m.add(f3)
  return m
}
