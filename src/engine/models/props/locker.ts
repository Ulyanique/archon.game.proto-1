import * as THREE from 'three'
import { mat } from '../../materials'
import { bx, std } from '../primitives'

export function lockerMesh() {
  const g = new THREE.Group()
  g.add(bx(mat('green'), 0.9, 1.2, 0.6, 0, 0.6, 0))
  g.add(bx(std('#222'), 0.04, 0.3, 0.04, 0.3, 0.7, 0.32))
  g.add(bx(std('#caa030', { e: '#caa030', ei: 0.7 }), 0.14, 0.05, 0.02, -0.2, 1.0, 0.31))
  return g
}
