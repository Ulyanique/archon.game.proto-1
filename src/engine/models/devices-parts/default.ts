import * as THREE from 'three'
import { bx, std } from '../primitives'
export function buildDefault(g: THREE.Group) {
  let size: [number, number, number] = [1, 1.4, 1]
  let light: THREE.Mesh | undefined
  g.add(bx(std('#555'), 0.5, 0.5, 0.5, 0, 0.25, 0))
  return { size, light }
}
