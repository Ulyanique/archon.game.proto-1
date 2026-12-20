import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, linen } from '../../assemblies/resources'
import { mat } from '../../materials'

/** A lived-in bed for Marta: pillow, folded wool blanket and a small tea/book ledge. */
export function buildMartaBedDetails() {
  const p = new Parts()
  const wood = mat('wood')
  p.round('marta-pillow', linen, [0.64, 0.1, 0.38], [0, 0.66, -0.68], 0.035)
  p.round('marta-quilt', mat('rust'), [0.78, 0.065, 0.92], [0, 0.68, 0.33], 0.025)
  p.box('marta-bedside-ledge', wood, [0.48, 0.035, 0.2], [0.78, 0.78, -0.28])
  p.cylinder('marta-tea-glass', enamel, 0.035, 0.09, [0.68, 0.84, -0.28])
  p.box('marta-folded-papers', mat('green'), [0.16, 0.025, 0.12], [0.88, 0.81, -0.28], [0, -0.12, 0])
  batchStaticAssembly(p.g)
  return p.g
}
