import { foliage } from '../foliage'
import { ball, soil } from '../resources'
import type { KitMeshContext } from './context'
export function buildPlanter(ctx: KitMeshContext) {
  const { p, wood } = ctx

  p.box('soil', soil, [1.35, 0.25, 1.35], [0, 0.17, 0])

  for (const x of [-0.72, 0.72]) p.box('bed-wall', wood, [0.09, 0.42, 1.5], [x, 0.21, 0])

  for (const z of [-0.72, 0.72]) p.box('bed-wall', wood, [1.5, 0.42, 0.09], [0, 0.21, z])

  for (let i = 0; i < 7; i++) p.add('herbs', ball, foliage(), [0.2, 0.25, 0.2], [Math.sin(i * 2.4) * 0.45, 0.43, Math.cos(i * 2.4) * 0.45])
}
