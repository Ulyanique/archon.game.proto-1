import { finishMaterial } from '../../finishes'
import { mat } from '../../materials'
import { label } from '../label'
import { metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildWorkbench(ctx: KitMeshContext) {
  const { p, wood, dark } = ctx

  const coating = finishMaterial('paintedSteel', '#687b70')

  p.box('hardwood-worktop', wood, [2.25, 0.09, 0.85], [0, 0.94, 0])

  for (const x of [-0.97, 0.97])
    for (const z of [-0.32, 0.32]) {
      p.box('bench-angle-leg', coating, [0.055, 0.9, 0.055], [x, 0.45, z])
      p.box('bench-foot', metal, [0.14, 0.02, 0.14], [x, 0.02, z])
    }

  for (const z of [-0.32, 0.32]) p.box('bench-stretcher', coating, [2, 0.055, 0.04], [0, 0.22, z])

  p.box('undershelf', coating, [1.9, 0.035, 0.6], [0, 0.25, 0])

  p.box('tool-board', coating, [2.2, 0.95, 0.035], [0, 1.52, -0.4])

  for (let row = 0; row < 7; row++)
    for (let col = 0; col < 16; col++) p.box('peg-hole', dark, [0.012, 0.012, 0.003], [-1 + col * 0.13, 1.14 + row * 0.12, -0.379])

  for (let i = 0; i < 5; i++) {
    const x = -0.85 + i * 0.19
    p.beam('spanner-shaft', metal, [x, 1.34, -0.35], [x, 1.65 + (i % 2) * 0.08, -0.35], 0.012)
    p.ring('spanner-ring', metal, 0.032, [x, 1.67 + (i % 2) * 0.08, -0.35])
    p.box('tool-hook', metal, [0.035, 0.012, 0.06], [x, 1.69, -0.37])
  }

  p.beam('hammer-handle', wood, [0.3, 1.33, -0.34], [0.3, 1.68, -0.34], 0.019)

  p.box('hammer-head', metal, [0.19, 0.07, 0.06], [0.3, 1.7, -0.34])

  for (const x of [0.57, 0.74, 0.91]) {
    p.cylinder('driver-handle', mat('rubber'), 0.024, 0.13, [x, 1.54, -0.34])
    p.beam('driver-shaft', metal, [x, 1.6, -0.34], [x, 1.78, -0.34], 0.007)
  }

  p.cylinder('vise-base', metal, 0.13, 0.045, [0.67, 1.01, 0.25])

  p.box('vise-body', metal, [0.22, 0.13, 0.2], [0.67, 1.09, 0.28])

  for (const z of [0.22, 0.43]) p.box('vise-jaw', metal, [0.26, 0.095, 0.045], [0.67, 1.17, z])

  p.beam('vise-screw', metal, [0.67, 1.08, 0.25], [0.67, 1.08, 0.5], 0.018)

  p.beam('vise-tommy-bar', metal, [0.55, 1.08, 0.5], [0.8, 1.08, 0.5], 0.008)

  p.box('repair-mat', mat('rubber'), [0.64, 0.008, 0.42], [-0.4, 0.99, 0.03])

  for (let i = 0; i < 5; i++) p.cylinder('loose-bolt', metal, 0.012, 0.045, [-0.57 + i * 0.06, 1.01, 0.13], [0, 0, Math.PI / 2])

  p.box('bench-label', label('ИНСТРУМЕНТ / 09'), [0.6, 0.13, 0.005], [-0.6, 0.88, 0.43])
}
