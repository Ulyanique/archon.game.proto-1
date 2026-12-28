import { mat } from '../../materials'
import { enamel } from '../resources'
import { windowGlowGeometry, windowGlowMats } from '../../world/window-glow'
import type { KitMeshContext } from './context'
export function buildWindow(ctx: KitMeshContext) {
  const { p } = ctx

  for (const x of [-0.7, 0.7]) p.box('jamb', enamel, [0.06, 1.25, 0.14], [x, 0, 0])

  for (const y of [-0.62, 0.62]) p.box('rail', enamel, [1.46, 0.06, 0.14], [0, y, 0])

  p.box('mullion', enamel, [0.04, 1.2, 0.12], [0, 0, 0.01])
  p.box('sill', mat('concrete'), [1.65, 0.09, 0.38], [0, -0.68, 0.08])

  // Прозрачное стекло в настоящем проёме; его тонкая коллизия задана в kit-contract.
  p.box('glazing', mat('glass'), [1.34, 1.13, 0.012], [0, 0, -0.01])
  // Занавеска со светом; какому окну гореть, решает сборка чанка по его месту.
  // Перед стеклом: оно пишет глубину и закрыло бы плоскость за собой.
  p.add('window-glow', windowGlowGeometry(), windowGlowMats[0]!, [1, 1, 1], [0, 0, 0.004])
}
