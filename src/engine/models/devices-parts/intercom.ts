import * as THREE from 'three'
import { bx, std } from '../primitives'
export function buildIntercom(g: THREE.Group) {
  let size: [number, number, number] = [1, 1.4, 1]
  let light: THREE.Mesh | undefined
  g.add(bx(std('#222', { m: 0.7 }), 0.3, 0.45, 0.2, 0, 1.3, 0))
  light = bx(std('#400', { e: '#ff3a2a', ei: 2.4 }), 0.08, 0.08, 0.03, 0, 1.45, 0.11)
  g.add(light)
  g.add(bx(std('#222', { m: 0.7 }), 0.1, 1.1, 0.1, 0, 0.55, -0.05))
  size = [0.3, 1.5, 0.3]
  return { size, light }
}
