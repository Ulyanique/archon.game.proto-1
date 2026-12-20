import { Parts } from '../../assemblies'
import { mat } from '../../materials'
import { finishHomeObject } from '../finish-object'

export function buildEntryThreshold() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.box('porch-slab', mat('concrete2'), [3.2, 0.22, 1.48], [0, 0.11, 0])
  p.box('threshold', steel, [1.48, 0.035, 0.2], [0, 0.235, -0.58])
  // Recessed boot-cleaning grate with individual bars.
  p.box('boot-grate-frame', dark, [0.84, 0.035, 0.48], [0, 0.245, 0.3])
  for (let x = -0.36; x <= 0.36; x += 0.09) p.box('boot-grate-bar', steel, [0.025, 0.035, 0.44], [x, 0.27, 0.3])
  for (const x of [-1.32, 1.32]) {
    for (const z of [-0.48, 0.52]) p.box('porch-handrail-post', steel, [0.045, 0.86, 0.045], [x, 0.62, z])
    p.beam('porch-handrail', steel, [x, 1.03, -0.48], [x, 1.03, 0.52], 0.035)
  }
  p.box('porch-ceiling-lamp-housing', dark, [0.42, 0.11, 0.2], [0, 2.79, -0.36])
  p.box('porch-ceiling-lamp-glass', mat('glass'), [0.34, 0.035, 0.14], [0, 2.72, -0.36])
  return finishHomeObject(p, 'res:exterior:porch', -24, 0, 31.55)
}
