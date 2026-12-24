import { fabric, painted } from '../finish'
import { bx, cy } from '../primitives'
import type { FurnitureMeshContext } from './context'
export function buildShelf(ctx: FurnitureMeshContext) {
  const { g, steel, woodDark, rust, cloth } = ctx

  for (const y of [0.1, 0.62, 1.14]) g.add(bx(steel, 1.6, 0.05, 0.42, 0, y, 0))

  g.add(bx(steel, 0.05, 1.7, 0.42, -0.78, 0.85, 0))
  g.add(bx(steel, 0.05, 1.7, 0.42, 0.78, 0.85, 0))

  g.add(bx(woodDark, 1.6, 1.7, 0.04, 0, 0.85, -0.2))

  // банки/коробки на полках
  const card = fabric('#8a7658', 0.4), label = fabric('#c4b998'), olive = painted('#565c40', 0.7, 0.15)
  for (let i = 0; i < 9; i++) {
    const x = -0.62 + (i % 5) * 0.3, y = i < 5 ? 0.125 : 0.645, turn = Math.sin(i * 7.3) * 0.16, kind = i % 4
    if (kind === 1) {
      // Консервы стопкой: ободки и бумажная этикетка.
      for (const [dx, dz, up] of [[-0.055, 0, 0], [0.058, 0.02, 0], [0, 0.01, 1]] as const) g.add(cy(rust, 0.052, 0.1, x + dx, y + 0.05 + up * 0.103, dz), cy(label, 0.0528, 0.068, x + dx, y + 0.05 + up * 0.103, dz))
      continue
    }
    const tall = kind === 0 ? 0.23 : kind === 2 ? 0.17 : 0.27, wide = kind === 2 ? 0.25 : 0.2, box = bx(kind === 2 ? olive : kind === 0 ? card : cloth, wide, tall, 0.23, x, y + tall / 2, 0.02)
    box.rotation.y = turn
    g.add(box)
    const strip = bx(kind === 2 ? steel : label, kind === 2 ? 0.06 : 0.055, kind === 2 ? 0.035 : 0.075, 0.004, x + Math.sin(turn) * 0.117, y + tall * 0.62, 0.02 + Math.cos(turn) * 0.117)
    strip.rotation.y = turn
    g.add(strip)
  }
}
