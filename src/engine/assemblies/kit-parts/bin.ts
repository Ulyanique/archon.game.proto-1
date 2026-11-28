import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildBin(ctx: KitMeshContext) {
  const { p, dark } = ctx

  p.cylinder('bin-body', metal, 0.3, 0.82, [0, 0.42, 0])
  p.ring('rim', enamel, 0.3, [0, 0.85, 0], [Math.PI / 2, 0, 0])
  p.cylinder('dark-opening', dark, 0.27, 0.005, [0, 0.855, 0])

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    p.beam('rib', enamel, [0.3 * Math.sin(a), 0.08, 0.3 * Math.cos(a)], [0.3 * Math.sin(a), 0.81, 0.3 * Math.cos(a)], 0.008)
  }
}
