import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { enamel, linen } from '../../assemblies/resources'
import { mat } from '../../materials'

export function buildWardenParcel() {
  const p = new Parts()
  const string = mat('rust')
  p.round('unclaimed-parcel', mat('cloth'), [0.48, 0.24, 0.34], [0, 0.15, 0], 0.025)
  p.beam('parcel-twine-a', string, [-0.22, 0.15, 0], [0.22, 0.15, 0], 0.012)
  p.beam('parcel-twine-b', string, [0, 0.03, -0.16], [0, 0.27, 0.16], 0.012)
  p.box('parcel-address-tag', linen, [0.15, 0.09, 0.012], [0.05, 0.28, 0.1], [0, 0, -0.12])
  p.box('parcel-address-text', label('КВ. 3'), [0.1, 0.04, 0.006], [0.05, 0.28, 0.109])
  // Resident card file, with labelled dividers and three drawer pulls.
  p.box('resident-card-cabinet', mat('wood'), [0.44, 0.42, 0.34], [0.56, 0.22, 0])
  for (let y = 0.1; y <= 0.34; y += 0.12) {
    p.box('resident-card-drawer-line', mat('dark'), [0.4, 0.014, 0.018], [0.56, y, 0.18])
    p.box('resident-card-tab', enamel, [0.12, 0.045, 0.012], [0.56, y + 0.045, 0.19])
  }
  batchStaticAssembly(p.g)
  return p.g
}
