import { bx } from '../primitives'
import type { FurnitureMeshContext } from './context'
export function buildCratebox(ctx: FurnitureMeshContext) {
  const { g, wood, steel, woodDark } = ctx

  g.add(bx(wood, 1.0, 0.9, 0.8, 0, 0.45, 0))

  g.add(bx(steel, 1.02, 0.07, 0.82, 0, 0.86, 0))
  g.add(bx(steel, 1.02, 0.07, 0.82, 0, 0.06, 0))

  g.add(bx(woodDark, 0.3, 0.2, 0.02, 0, 0.5, 0.41))
}
