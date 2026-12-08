import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildSink(ctx: KitMeshContext) {
  const { p, dark } = ctx

  p.round('basin', enamel, [0.7, 0.16, 0.5], [0, 0.9, 0], 0.06)
  p.round('bowl-shadow', dark, [0.48, 0.015, 0.29], [0, 0.985, 0.01], 0.055)

  p.beam('supply-pipe', metal, [0.18, 0, -0.17], [0.18, 1.12, -0.17], 0.018)
  p.beam('spout', metal, [0.18, 1.12, -0.17], [0.18, 1.12, 0.05], 0.018)

  p.beam('waste-pipe', metal, [0, 0.82, 0], [0, 0.35, 0], 0.035)
  p.beam('wall-drain', metal, [0, 0.35, 0], [0, 0.35, -0.3], 0.035)
}
