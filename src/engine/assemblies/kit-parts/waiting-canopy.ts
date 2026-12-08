import { finishMaterial } from '../../finishes'
import { label } from '../label'
import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildWaitingCanopy(ctx: KitMeshContext) {
  const { p } = ctx

  const coating = finishMaterial('paintedSteel', '#82958a'),
    roof = finishMaterial('paintedSteel', '#bec5b5')

  for (const x of [-2.05, 2.05])
    for (const z of [-0.8, 0.8]) {
      p.box('canopy-post', coating, [0.08, 2.7, 0.08], [x, 1.35, z])
      p.box('base-plate', metal, [0.2, 0.02, 0.2], [x, 0.02, z])
      for (const dx of [-0.065, 0.065]) p.cylinder('anchor-bolt', enamel, 0.012, 0.04, [x + dx, 0.04, z])
      p.beam('knee-brace', metal, [x, 2.2, z], [x - Math.sign(x) * 0.4, 2.65, z], 0.018)
    }

  for (const z of [-0.8, 0.8]) p.box('canopy-purlin', coating, [4.4, 0.12, 0.06], [0, 2.67, z])

  // Поликарбонатный лист с уклоном и частыми рёбрами, не массивная плита.
  p.box('canopy-sheet', roof, [4.55, 0.025, 2.1], [0, 2.77, 0], [-0.06, 0, 0])

  for (let i = 0; i < 18; i++) p.box('sheet-rib', metal, [0.014, 0.015, 2.1], [-2.13 + i * 0.25, 2.79, 0], [-0.06, 0, 0])

  p.beam('drip-edge', metal, [-2.3, 2.69, -1.05], [2.3, 2.69, -1.05], 0.025)

  p.box('waiting-sign', label('ОЖИДАНИЕ / 09'), [1.65, 0.3, 0.025], [0, 2.48, 1.065])
}
