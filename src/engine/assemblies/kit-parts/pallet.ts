import { metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildPallet(ctx: KitMeshContext) {
  const { p, wood } = ctx

  for (const x of [-0.54, 0, 0.54]) p.box('pallet-runner', wood, [0.11, 0.09, 0.88], [x, 0.055, 0])

  for (let i = 0; i < 6; i++) p.box('pallet-deck-board', wood, [1.3, 0.035, 0.13], [0, 0.122, -0.375 + i * 0.15])

  for (const x of [-0.54, 0.54]) for (const z of [-0.37, 0.37]) p.cylinder('pallet-nail', metal, 0.008, 0.004, [x, 0.142, z])
}
