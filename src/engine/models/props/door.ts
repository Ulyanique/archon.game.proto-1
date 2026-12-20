import * as THREE from 'three'
import { mat } from '../../materials'
import { bx, std } from '../primitives'

export function doorMesh(w: number, h: number) {
  const g = new THREE.Group()
  g.add(bx(mat('metal'), w, h, 0.4, 0, h / 2, 0))
  const hz = bx(mat('hazard'), w * 0.9, 0.35, 0.44, 0, h * 0.18, 0)
  g.add(hz)
  g.add(bx(std('#111'), 0.12, 0.5, 0.5, w * 0.3, h * 0.55, 0))
  g.traverse((o) => {
    ;(o as THREE.Mesh).receiveShadow = true
  })
  return g
}
