import { mat } from '../../materials'
import { enamel, linen, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildMedicalBed(ctx: KitMeshContext) {
  const { p, dark } = ctx

  p.round('mattress', linen, [0.85, 0.16, 1.92], [0, 0.63, 0], 0.06)

  p.round('pillow', enamel, [0.65, 0.12, 0.36], [0, 0.77, -0.65], 0.055)

  for (const x of [-0.45, 0.45])
    for (const z of [-0.98, 0.98]) {
      p.cylinder('bed-post', metal, 0.025, 0.8, [x, 0.47, z])
      p.cylinder('castor', dark, 0.065, 0.045, [x, 0.07, z], [0, 0, Math.PI / 2])
    }

  for (const z of [-0.98, 0.98]) {
    p.beam('end-rail', metal, [-0.45, 0.88, z], [0.45, 0.88, z], 0.025)
    for (const x of [-0.3, 0, 0.3]) p.beam('end-spindle', metal, [x, 0.56, z], [x, 0.88, z], 0.012)
  }

  p.box('blanket', mat('cloth'), [0.88, 0.07, 0.9], [0, 0.75, 0.4])
}
