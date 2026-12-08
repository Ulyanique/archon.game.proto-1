import { mat } from '../../materials'
import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildRadiator(ctx: KitMeshContext) {
  const { p } = ctx

  for (let i = 0; i < 10; i++) p.round('cast-section', enamel, [0.075, 0.6, 0.14], [-0.5 + i * 0.11, 0.4, 0])

  for (const y of [0.16, 0.62]) p.beam('manifold', metal, [-0.63, y, 0], [0.63, y, 0], 0.025)

  p.cylinder('valve-wheel', mat('orange'), 0.05, 0.025, [0.64, 0.71, 0])
}
