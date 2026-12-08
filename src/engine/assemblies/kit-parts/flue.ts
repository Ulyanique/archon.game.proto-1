import { finishMaterial } from '../../finishes'
import { metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildFlue(ctx: KitMeshContext) {
  const { p } = ctx

  const pipe = finishMaterial('paintedSteel', '#68716b')

  p.cylinder('flue-riser', pipe, 0.056, 3.3, [0, 1.65, 0])

  for (const y of [0.3, 1.6, 2.8]) {
    p.ring('flue-clamp', metal, 0.063, [0, y, 0], [Math.PI / 2, 0, 0])
  }

  p.box('roof-flashing', pipe, [0.36, 0.025, 0.36], [0, 2.86, 0], [0, 0, -0.144])

  p.cylinder('flashing-collar', pipe, 0.115, 0.14, [0, 2.9, 0])

  p.cylinder('flue-weather-cap', metal, 0.12, 0.035, [0, 3.4, 0])

  for (const x of [-0.07, 0.07]) p.beam('cap-strut', metal, [x, 3.28, 0], [x, 3.4, 0], 0.007)
}
