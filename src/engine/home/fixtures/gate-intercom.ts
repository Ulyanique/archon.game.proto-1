import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { mat } from '../../materials'

export function buildGateGuardIntercom() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.box('guard-box', dark, [0.34, 0.46, 0.1], [0, 1.32, 0])
  p.box('speaker-grille', steel, [0.22, 0.14, 0.02], [0, 1.4, 0.055])
  p.cylinder('call-button', mat('orange'), 0.032, 0.025, [0, 1.2, 0.058], [Math.PI / 2, 0, 0])
  p.box('guard-plate', label('КАРАУЛ · БОЛЛАРД'), [0.32, 0.09, 0.012], [0, 1.62, 0.02])
  batchStaticAssembly(p.g)
  return p.g
}
