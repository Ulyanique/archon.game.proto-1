import { metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildBench(ctx: KitMeshContext) {
  const { p, wood } = ctx

  for (let i = 0; i < 5; i++) p.box('seat-slat', wood, [1.8, 0.045, 0.085], [0, 0.48, -0.2 + i * 0.1])

  for (let i = 0; i < 4; i++) p.box('back-slat', wood, [1.8, 0.1, 0.04], [0, 0.66 + i * 0.12, -0.25], [-0.12, 0, 0])

  for (const x of [-0.65, 0.65]) {
    for (const z of [-0.2, 0.2]) p.beam('frame-leg', metal, [x, 0.02, z], [x, 0.47, z], 0.026)
    p.beam('back-upright', metal, [x, 0.1, -0.23], [x, 1.08, -0.31], 0.026)
  }
}
