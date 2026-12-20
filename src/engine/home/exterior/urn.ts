import { Parts } from '../../assemblies'
import { label } from '../../assemblies/label'
import { mat } from '../../materials'
import { finishHomeObject } from '../finish-object'

export function buildUrn() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.cylinder('urn-body', steel, 0.19, 0.58, [0, 0.31, 0])
  p.cylinder('urn-rim', dark, 0.205, 0.055, [0, 0.61, 0])
  p.cylinder('urn-opening', mat('dark'), 0.13, 0.018, [0, 0.644, 0])
  p.box('urn-label', label('МУСОР'), [0.18, 0.045, 0.01], [0, 0.33, 0.19])
  return finishHomeObject(p, 'res:exterior:yard-urn', -18.35, 0, 32.15)
}
