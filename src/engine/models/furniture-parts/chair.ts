import { bx } from '../primitives'
import type { FurnitureMeshContext } from './context'
export function buildChair(ctx: FurnitureMeshContext) {
  const { g, cloth, steel } = ctx

  g.add(bx(cloth, 0.46, 0.07, 0.46, 0, 0.45, 0))

  g.add(bx(steel, 0.05, 0.44, 0.05, 0.19, 0.22, 0.19))
  g.add(bx(steel, 0.05, 0.44, 0.05, -0.19, 0.22, 0.19))

  g.add(bx(steel, 0.05, 0.44, 0.05, 0.19, 0.22, -0.19))
  g.add(bx(steel, 0.05, 0.44, 0.05, -0.19, 0.22, -0.19))

  g.add(bx(cloth, 0.46, 0.5, 0.06, 0, 0.72, -0.2))
}
