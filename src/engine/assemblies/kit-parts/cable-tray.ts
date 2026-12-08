import { metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildCableTray(ctx: KitMeshContext) {
  const { p, dark } = ctx

  for (const z of [-0.14, 0.14]) p.box('tray-side', metal, [3, 0.09, 0.025], [0, 0, z])

  for (let i = 0; i < 13; i++) p.box('tray-rung', metal, [0.025, 0.025, 0.28], [-1.43 + i * 0.24, -0.025, 0])

  for (const z of [-0.07, 0, 0.07]) p.beam('power-cable', dark, [-1.5, 0.025, z], [1.5, 0.025, z], 0.013)

  for (const x of [-1.1, 1.1]) {
    p.beam('tray-wall-bracket', metal, [x, -0.07, 0.14], [x, -0.07, -0.5], 0.018)
    p.beam('tray-brace', metal, [x, -0.07, 0], [x, -0.32, -0.5], 0.012)
    p.box('tray-backplate', metal, [0.1, 0.38, 0.025], [x, -0.15, -0.5])
  }
}
