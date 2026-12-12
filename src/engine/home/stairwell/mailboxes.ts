import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { enamel, linen, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

export function buildLobbyMailboxes() {
  const p = new Parts()
  const dark = mat('dark')

  p.box('mailbox-frame', dark, [0.94, 0.56, 0.14], [0, 1.48, 0.07])
  p.box('mailbox-top-slope', metal, [0.96, 0.04, 0.15], [0, 1.77, 0.07], [0.18, 0, 0])
  const cells: readonly [number, string][] = [
    [-0.33, 'КВ. 1'],
    [-0.11, 'КВ. 2'],
    [0.11, 'КВ. 3'],
    [0.33, 'ВАХТА'],
  ]
  for (const [cx, tag] of cells) {
    p.round('mailbox-door', enamel, [0.2, 0.48, 0.018], [cx, 1.48, 0.142], 0.008)
    p.box('mail-slot', dark, [0.15, 0.018, 0.014], [cx, 1.64, 0.15])
    p.box('mail-slot-flap', metal, [0.16, 0.024, 0.014], [cx, 1.652, 0.152], [-0.2, 0, 0])
    p.box('cell-plate', label(tag), [0.14, 0.048, 0.008], [cx, 1.54, 0.153])
    p.cylinder('cell-lock', metal, 0.01, 0.014, [cx + 0.065, 1.38, 0.152], [Math.PI / 2, 0, 0])
  }
  // Уголок извещения/квитанции, торчащий из ячейки Квартиры №3
  p.box('kv3-notice-slip', linen, [0.11, 0.065, 0.006], [0.11, 1.65, 0.162], [0.35, 0, -0.08])

  batchStaticAssembly(p.g)
  return p.g
}
