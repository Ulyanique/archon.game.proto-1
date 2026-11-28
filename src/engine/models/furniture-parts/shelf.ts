import { bx } from '../primitives'
import type { FurnitureMeshContext } from './context'
export function buildShelf(ctx: FurnitureMeshContext) {
  const { g, steel, woodDark, rust, cloth } = ctx

  for (const y of [0.1, 0.62, 1.14]) g.add(bx(steel, 1.6, 0.05, 0.42, 0, y, 0))

  g.add(bx(steel, 0.05, 1.7, 0.42, -0.78, 0.85, 0))
  g.add(bx(steel, 0.05, 1.7, 0.42, 0.78, 0.85, 0))

  g.add(bx(woodDark, 1.6, 1.7, 0.04, 0, 0.85, -0.2))

  // банки/коробки на полках
  for (let i = 0; i < 9; i++) {
    const x = -0.62 + (i % 5) * 0.3,
      y = i < 5 ? 0.2 : 0.72
    g.add(bx(i % 3 ? rust : cloth, 0.2, 0.24, 0.22, x, y + 0.12, 0.02))
  }
}
