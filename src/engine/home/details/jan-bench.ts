import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, linen } from '../../assemblies/resources'
import { mat } from '../../materials'

/** Yan's fitter/electrician bench accessories, grouped in the same orientation as the second-floor table. */
export function buildJanBenchDetails() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  // Two threaded riser couplings, a pipe wrench, multimeter and porcelain fuses on the tabletop.
  for (const x of [-0.48, 0.48]) {
    p.cylinder('riser-union', steel, 0.052, 0.13, [x, 0.86, -0.22], [Math.PI / 2, 0, 0])
    p.ring('union-thread', dark, 0.047, [x, 0.86, -0.15], [Math.PI / 2, 0, 0])
  }
  p.beam('pipe-wrench-handle', dark, [-0.34, 0.84, 0.12], [0.2, 0.84, 0.12], 0.018)
  p.box('pipe-wrench-jaw', steel, [0.16, 0.05, 0.045], [0.24, 0.86, 0.12], [0, 0, -0.3])
  p.round('multimeter-body', dark, [0.19, 0.12, 0.13], [-0.28, 0.86, 0.2], 0.012)
  p.box('multimeter-screen', mat('green'), [0.11, 0.045, 0.008], [-0.28, 0.88, 0.27])
  for (let i = 0; i < 3; i++) p.cylinder('porcelain-fuse', enamel, 0.03, 0.13, [0.02 + i * 0.12, 0.85, -0.26], [Math.PI / 2, 0, 0])
  p.box('riser-diagram', linen, [0.42, 0.012, 0.28], [0.42, 0.84, 0.2], [0, 0.06, 0])
  p.beam('diagram-line-a', mat('orange'), [0.28, 0.853, 0.18], [0.48, 0.853, 0.18], 0.004)
  p.beam('diagram-line-b', mat('green'), [0.38, 0.853, 0.08], [0.38, 0.853, 0.32], 0.004)
  batchStaticAssembly(p.g)
  return p.g
}
