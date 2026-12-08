import { label } from '../label'
import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildWallVent(ctx: KitMeshContext) {
  const { p, dark } = ctx

  p.round('condenser-case', enamel, [1.25, 0.62, 0.38], [0, 0, 0.1])

  for (const x of [-0.34, 0.34]) {
    p.cylinder('fan-recess', dark, 0.235, 0.012, [x, 0, 0.3], [Math.PI / 2, 0, 0])
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2
      p.box('fan-blade', metal, [0.08, 0.29, 0.012], [x + Math.sin(a) * 0.07, Math.cos(a) * 0.07, 0.315], [0, 0, -a + 0.4])
    }
    for (const r of [0.09, 0.16, 0.23]) p.ring('fan-grille', metal, r, [x, 0, 0.34])
    for (const d of [-0.12, 0.12]) p.beam('grille-strut', metal, [x + d, -0.2, 0.34], [x + d, 0.2, 0.34], 0.004)
    p.cylinder('fan-hub', enamel, 0.038, 0.035, [x, 0, 0.345], [Math.PI / 2, 0, 0])
    p.beam('wall-bracket', metal, [x, -0.35, -0.1], [x, -0.35, 0.32], 0.025)
  }

  p.beam('insulated-line', dark, [0.6, -0.1, -0.07], [0.73, -0.1, -0.07], 0.025)

  p.beam('pipe-riser', dark, [0.73, -0.1, -0.07], [0.73, -0.9, -0.07], 0.025)

  p.box('rating-plate', label('ТЕХ / 09'), [0.2, 0.07, 0.005], [0, -0.23, 0.3])
}
