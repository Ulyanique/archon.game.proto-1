import { Parts, batchStaticAssembly } from '../../assemblies'
import { linen } from '../../assemblies/resources'
import { mat } from '../../materials'

/** Ilya Tomin's hand-made listening screwdriver and a frequency card beside the north-east heating riser. */
export function buildTominListeningShelf() {
  const p = new Parts()
  const wood = mat('wood')
  const steel = mat('metal')
  p.box('tomin-shelf', wood, [0.58, 0.04, 0.22], [-18.52, 1.05, 27.56])
  p.beam('listening-screwdriver-shaft', steel, [-18.68, 1.1, 27.56], [-18.4, 1.1, 27.56], 0.009)
  p.cylinder('listening-screwdriver-handle', mat('rust'), 0.034, 0.11, [-18.73, 1.1, 27.56], [0, 0, Math.PI / 2])
  p.box('frequency-card', linen, [0.22, 0.14, 0.006], [-18.38, 1.13, 27.57], [0, 0, -0.08])
  p.box('frequency-ink-line', mat('orange'), [0.15, 0.008, 0.008], [-18.38, 1.14, 27.575], [0, 0, -0.08])
  batchStaticAssembly(p.g)
  return p.g
}
