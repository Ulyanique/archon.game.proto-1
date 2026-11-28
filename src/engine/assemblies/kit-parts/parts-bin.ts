import { metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildPartsBin(ctx: KitMeshContext) {
  const { p, dark } = ctx

  p.box('bin-bottom', metal, [0.65, 0.035, 0.6], [0, 0.025, 0])

  for (const x of [-0.31, 0.31]) p.box('bin-side', metal, [0.035, 0.3, 0.6], [x, 0.18, 0])

  for (const z of [-0.28, 0.28]) p.box('bin-end', metal, [0.65, 0.3, 0.035], [0, 0.18, z])

  for (let i = 0; i < 12; i++)
    p.cylinder(
      'stored-bearing',
      dark,
      0.045,
      0.035,
      [-0.22 + (i % 4) * 0.14, 0.08 + Math.floor(i / 4) * 0.025, -0.16 + Math.floor(i / 4) * 0.15],
      [Math.PI / 2, 0, i * 0.2],
    )
}
