import * as THREE from 'three'
import { bx, std } from '../primitives'
export function buildBreakerMain(g: THREE.Group) {
  let size: [number, number, number] = [1, 1.4, 1]
  let light: THREE.Mesh | undefined
  g.add(bx(std('#3a3d40', { m: 0.7 }), 0.8, 1.3, 0.3, 0, 0.9, 0))
  g.add(bx(std('#c33'), 0.1, 0.5, 0.1, 0, 1.0, 0.2))
  light = bx(std('#300', { e: '#ff6a2a', ei: 2 }), 0.1, 0.1, 0.04, 0.25, 1.4, 0.16)
  g.add(light)
  size = [0.8, 1.3, 0.3]
  return { size, light }
}
