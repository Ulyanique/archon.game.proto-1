import { label } from '../label'
import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildUtilityBox(ctx: KitMeshContext) {
  const { p, dark } = ctx

  p.round('junction-cabinet', metal, [0.34, 0.46, 0.13], [0, 0, 0.02])

  p.box('cabinet-door', enamel, [0.3, 0.41, 0.018], [0, 0, 0.098])

  p.box('electrical-warning', label('!  220'), [0.18, 0.09, 0.006], [0, 0.07, 0.111])

  p.cylinder('cabinet-latch', metal, 0.014, 0.018, [0.1, -0.09, 0.12], [Math.PI / 2, 0, 0])

  for (const x of [-0.09, 0.09]) {
    p.cylinder('cable-gland', metal, 0.025, 0.05, [x, -0.25, 0.015])
    p.beam('conduit', dark, [x, -0.27, 0.015], [x, -1.45, 0.015], 0.015)
  }
}
