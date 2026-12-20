import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildDownpipe(ctx: KitMeshContext) {
  const { p } = ctx

  p.cylinder('rainwater-pipe', metal, 0.045, 3.4, [0, 1.7, 0])

  for (const y of [0.5, 2.5]) p.ring('pipe-clamp', enamel, 0.05, [0, y, 0], [Math.PI / 2, 0, 0])

  p.beam('outlet', metal, [0, 0.12, 0], [0, 0.07, 0.3], 0.045)
}
