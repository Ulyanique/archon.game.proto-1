import { Parts } from '../../assemblies'
import { label } from '../../assemblies/label'
import { enamel } from '../../assemblies/resources'
import { mat } from '../../materials'
import { finishHomeObject } from '../finish-object'

export function buildHouseNumber() {
  const p = new Parts()
  p.box('house-number-backing', mat('dark'), [1.08, 0.52, 0.045], [0, 0, 0])
  p.box('house-number-enamel', enamel, [1.0, 0.44, 0.028], [0, 0, 0.03])
  p.box('house-number-title', label('КОРПУС 2'), [0.82, 0.15, 0.012], [0, 0.11, 0.05])
  p.box('house-number-subtitle', label('ПОДЪЕЗД 1 · КВ. 1–3'), [0.88, 0.11, 0.012], [0, -0.12, 0.05])
  return finishHomeObject(p, 'res:exterior:house-sign', -22.25, 2.35, 31.22)
}
