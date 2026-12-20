import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { enamel } from '../../assemblies/resources'
import { mat } from '../../materials'

export function buildResidentialRiser() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  // Main switchboard on the north wall, labelled for the building supply.
  p.round('main-switchboard-body', enamel, [0.72, 0.98, 0.2], [0, 1.55, 0.04], 0.025)
  p.box('main-switchboard-door', steel, [0.66, 0.88, 0.025], [0, 1.55, 0.15])
  p.box('main-switchboard-title', label('ВРУ · КОРПУС 2'), [0.56, 0.11, 0.01], [0, 1.91, 0.169])
  p.box('main-switchboard-schematic', mat('dark'), [0.25, 0.28, 0.014], [-0.17, 1.54, 0.17])
  for (const x of [-0.19, -0.06, 0.07, 0.2]) p.box('main-breaker', enamel, [0.07, 0.13, 0.03], [x, 1.32, 0.18])
  p.cylinder('main-meter', mat('glass'), 0.075, 0.025, [0.19, 1.62, 0.18], [Math.PI / 2, 0, 0])
  p.box('main-switchboard-lock', dark, [0.024, 0.12, 0.024], [0.27, 1.53, 0.18])
  // Rigid conduit is continuous through floors, with a branch box at each landing.
  p.beam('residential-power-riser', steel, [0.47, 0.08, 0.025], [0.47, 9.35, 0.025], 0.035)
  for (const y of [3.18, 6.38, 9.24]) {
    p.box('riser-junction-box', enamel, [0.2, 0.18, 0.11], [0.47, y, 0.025])
    p.beam('riser-branch', steel, [0.47, y - 0.25, 0.025], [0.18, y - 0.25, 0.025], 0.018)
  }
  batchStaticAssembly(p.g)
  p.g.position.set(-26.55, 0, 21.32)
  p.g.name = 'res:f1:main-switchboard'
  return p.g
}
