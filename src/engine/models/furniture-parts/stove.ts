import * as THREE from 'three'
import { bx, cy, std } from '../primitives'
import type { FurnitureMeshContext } from './context'
export function buildStove(ctx: FurnitureMeshContext) {
  const { g, dark, steel, markLight } = ctx

  g.add(bx(dark, 0.8, 0.9, 0.7, 0, 0.45, 0))

  g.add(bx(steel, 0.7, 0.1, 0.6, 0, 0.92, 0))

  g.add(cy(std('#c8681a', { e: '#ff6a14', ei: 0.7 }), 0.16, 0.04, 0, 0.98, 0))

  g.add(cy(steel, 0.06, 0.5, 0.2, 1.2, -0.25))

  const sl = new THREE.PointLight(0xff7a2a, 1.1, 3.4, 2)
  sl.position.set(0, 1.0, 0.1)
  markLight(sl, 'fire')
}
