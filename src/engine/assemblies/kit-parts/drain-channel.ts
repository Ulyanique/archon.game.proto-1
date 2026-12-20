import { metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildDrainChannel(ctx: KitMeshContext) {
  const { p, dark } = ctx

  p.box('drain-recess', dark, [2.1, 0.012, 0.2], [0, 0.017, 0])

  for (const z of [-0.1, 0.1]) p.box('drain-frame', metal, [2.16, 0.025, 0.025], [0, 0.024, z])

  for (let i = 0; i < 36; i++) p.box('grate-bar', metal, [0.022, 0.018, 0.18], [-1.025 + i * 0.0585, 0.029, 0])
}
