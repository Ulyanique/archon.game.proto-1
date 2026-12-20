import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

export function buildStairwellBulkhead() {
  const p = new Parts()
  const dark = mat('dark')
  p.box('bulkhead-wall-plate', dark, [0.22, 0.28, 0.045], [0, 0, 0])
  p.round('bulkhead-cage', metal, [0.25, 0.19, 0.1], [0.055, 0.04, 0.08], 0.018)
  p.box('bulkhead-diffuser', enamel, [0.17, 0.12, 0.055], [0.06, 0.04, 0.13])
  batchStaticAssembly(p.g)
  return p.g
}
