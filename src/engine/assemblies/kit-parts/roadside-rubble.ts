import * as THREE from 'three'
import { mulberry } from '../../noise'
import { geo, rubbleStone } from '../resources'
import type { KitMeshContext } from './context'
export function buildRoadsideRubble(ctx: KitMeshContext) {
  const { variant, p } = ctx

  const r = mulberry(517 + variant)

  const stone = geo('aggregate-stone', () => new THREE.IcosahedronGeometry(1, 0))

  for (let i = 0; i < 19; i++) {
    const radius = 0.02 + r() * 0.045
    p.add(
      'aggregate-stone',
      stone,
      rubbleStone,
      [radius, radius * 0.5, radius * 0.75],
      [(r() - 0.5) * 0.7, radius * 0.3, (r() - 0.5) * 2],
      [r(), r() * 6, r()],
    )
  }
}
