import * as THREE from 'three'
import { bx, std } from '../primitives'
export function buildRouter(g: THREE.Group) {
  let size: [number, number, number] = [1, 1.4, 1]
  let light: THREE.Mesh | undefined
  g.add(bx(std('#1a1c1e', { m: 0.7 }), 2.4, 1.0, 0.8, 0, 0.5, 0))
  for (const x of [-0.7, 0, 0.7]) g.add(bx(std('#102018', { e: '#ffb040', ei: 1.4 }), 0.55, 0.35, 0.05, x, 1.1, 0.25))
  light = bx(std('#300', { e: '#ffb040', ei: 2 }), 0.1, 0.1, 0.04, 1.0, 0.9, 0.42)
  g.add(light)
  size = [2.4, 1.2, 0.8]
  return { size, light }
}
