import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { linen } from '../../assemblies/resources'
import { mat } from '../../materials'

export function buildWardenDesk() {
  const p = new Parts()
  const wood = mat('wood')
  const steel = mat('metal')
  const dark = mat('dark')
  p.box('desk-top', wood, [1.06, 0.05, 0.52], [0, 0.96, 0])
  p.box('desk-riser', wood, [1.04, 0.14, 0.16], [0, 1.05, -0.17])
  for (const sx of [-0.47, 0.47]) {
    for (const sz of [-0.21, 0.21]) p.box('desk-leg', steel, [0.05, 0.94, 0.05], [sx, 0.47, sz])
  }
  p.box('ledger-cover', dark, [0.34, 0.025, 0.24], [-0.08, 1.0, 0.04], [0, 0.12, 0])
  p.box('ledger-pages', linen, [0.31, 0.02, 0.21], [-0.08, 1.015, 0.04], [0, 0.12, 0])
  p.cylinder('ink-cup', steel, 0.032, 0.08, [0.28, 1.02, -0.04])
  p.box('warden-sign', label('ВАХТА · ДОМОВАЯ КНИГА'), [0.68, 0.12, 0.012], [0, 1.48, -0.25])
  batchStaticAssembly(p.g)
  return p.g
}
