import { mat } from '../../materials'
import { enamel, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildMedicalCabinet(ctx: KitMeshContext) {
  const { p, dark } = ctx

  p.box('cabinet-back', enamel, [1.1, 1.7, 0.04], [0, 0.95, -0.21])

  for (const x of [-0.53, 0.53]) p.box('cabinet-side', enamel, [0.04, 1.7, 0.46], [x, 0.95, 0])

  for (const y of [0.12, 0.75, 1.25, 1.79]) p.box('cabinet-shelf', enamel, [1.1, 0.035, 0.46], [0, y, 0])

  for (const x of [-0.45, 0.45]) for (const z of [-0.15, 0.15]) p.cylinder('cabinet-foot', metal, 0.025, 0.14, [x, 0.07, z])

  for (const x of [-0.27, 0.27]) {
    p.box('lower-door', enamel, [0.515, 0.56, 0.025], [x, 0.44, 0.238])
    p.box('glass-door', mat('glass'), [0.485, 0.93, 0.014], [x, 1.27, 0.238])
    for (const edge of [-0.255, 0.255]) p.box('door-stile', metal, [0.025, 1, 0.028], [x + edge, 1.27, 0.24])
    for (const y of [0.78, 1.76]) p.box('door-rail', metal, [0.53, 0.025, 0.028], [x, y, 0.24])
    p.beam('cabinet-handle', metal, [x * 0.2, 1.1, 0.28], [x * 0.2, 1.27, 0.28], 0.01)
  }

  for (const y of [0.84, 1.34])
    for (let i = 0; i < 6; i++) {
      p.cylinder('medicine-bottle', i % 2 ? enamel : metal, 0.04, 0.13, [-0.4 + i * 0.16, y, 0.03])
      p.cylinder('medicine-cap', dark, 0.042, 0.02, [-0.4 + i * 0.16, y + 0.073, 0.03])
    }
}
