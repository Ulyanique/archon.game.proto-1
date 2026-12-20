import { finishMaterial } from '../../finishes'
import { metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildCivicBench(ctx: KitMeshContext) {
  const { p, wood } = ctx

  const concrete = finishMaterial('castConcrete'),
    steel = finishMaterial('paintedSteel', '#4d6157')

  for (const x of [-0.83, 0.83]) {
    p.round('precast-foot', concrete, [0.3, 0.43, 0.64], [x, 0.215, 0], 0.025, 1)
    p.box('seat-bracket', steel, [0.4, 0.035, 0.58], [x, 0.438, 0])
    p.box('back-stay', steel, [0.045, 0.73, 0.05], [x, 0.67, -0.3], [-0.12, 0, 0])
    for (const z of [-0.22, 0.22]) p.cylinder('anchor-bolt', metal, 0.018, 0.016, [x, 0.465, z])
    p.beam('arm-post', steel, [x, 0.47, 0.17], [x, 0.71, 0.17], 0.02)
    p.round('arm-rest', wood, [0.09, 0.045, 0.53], [x, 0.73, -0.03], 0.018, 1)
  }

  for (let i = 0; i < 5; i++) p.round('seat-board', wood, [2.18, 0.055, 0.105], [0, 0.482, -0.24 + i * 0.12], 0.009, 1)

  for (let i = 0; i < 3; i++) p.round('back-board', wood, [2.18, 0.13, 0.055], [0, 0.69 + i * 0.15, -0.32 - i * 0.018], 0.009, 1)
}
