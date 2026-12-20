import { label } from '../label'
import type { KitMeshContext } from './context'
export function buildSupplyStack(ctx: KitMeshContext) {
  const { p, wood } = ctx

  for (const y of [0.08, 0.48, 0.89]) p.box('crate-batten', wood, [1.2, 0.06, 0.8], [0, y, 0])

  for (const x of [-0.56, 0.56]) for (const z of [-0.36, 0.36]) p.box('crate-stile', wood, [0.07, 0.9, 0.07], [x, 0.47, z])

  for (let i = 0; i < 6; i++) for (const z of [-0.38, 0.38]) p.box('crate-plank', wood, [0.18, 0.8, 0.035], [-0.5 + i * 0.2, 0.48, z])

  p.box('supply-label', label('ПРИПАСЫ / 09'), [0.7, 0.18, 0.008], [0, 0.61, -0.405], [0, Math.PI, 0])
}
