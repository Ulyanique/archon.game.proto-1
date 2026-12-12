import { Parts } from '../../assemblies'
import { label } from '../../assemblies/label'
import { enamel } from '../../assemblies/resources'
import { mat } from '../../materials'
import { finishHomeObject } from '../finish-object'

export function buildSupplyCabinet() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.round('input-cabinet', enamel, [0.5, 0.74, 0.2], [0, 0.39, 0], 0.025)
  p.box('cabinet-door', steel, [0.43, 0.65, 0.018], [0, 0.39, 0.112])
  p.box('cabinet-warning', label('ВВОД · 380 В'), [0.32, 0.075, 0.01], [0, 0.58, 0.126])
  p.box('cabinet-handle', dark, [0.022, 0.16, 0.024], [0.16, 0.39, 0.13])
  p.cylinder('cabinet-lock', dark, 0.014, 0.018, [-0.14, 0.39, 0.13], [Math.PI / 2, 0, 0])
  p.beam('service-conduit', steel, [0.15, 0.75, 0.02], [0.15, 2.62, 0.02], 0.022)
  p.beam('grounding-downlead', dark, [-0.22, 0.03, 0.12], [-0.22, 1.0, 0.12], 0.014)
  p.beam('grounding-bond', steel, [-0.22, 0.05, 0.12], [0.18, 0.05, 0.12], 0.014)
  p.beam('wall-entry-elbow', steel, [0.15, 2.62, 0.02], [0.15, 2.84, -0.14], 0.022)
  return finishHomeObject(p, 'res:exterior:input-cabinet', -28.4, 0, 31.24)
}
