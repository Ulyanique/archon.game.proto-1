import { mat } from '../materials'
import { Parts } from './parts'
import { enamel, metal } from './resources'

export function humanDoorLeaf(w: number, h: number) {
  const p = new Parts()
  // Четыре части полотна вокруг сквозного выреза, а не стекло поверх стали.
  const ow = w * 0.5,
    bottom = h * 0.61,
    top = h * 0.85
  for (const side of [-1, 1]) p.box('steel-leaf', enamel, [(w - ow) / 2, h, 0.065], [(side * (w + ow)) / 4, h / 2, 0])
  p.box('steel-leaf-bottom', enamel, [ow, bottom, 0.065], [0, bottom / 2, 0])
  p.box('steel-leaf-top', enamel, [ow, h - top, 0.065], [0, (h + top) / 2, 0])
  p.box('inset-lower-panel', metal, [w - 0.18, h * 0.4, 0.018], [0, h * 0.28, 0.045])
  for (const x of [-ow / 2, ow / 2]) p.box('vision-frame', metal, [0.025, top - bottom + 0.025, 0.085], [x, (top + bottom) / 2, 0])
  for (const y of [bottom, top]) p.box('vision-frame', metal, [ow + 0.025, 0.025, 0.085], [0, y, 0])
  p.box('wired-glass', mat('glass'), [ow - 0.02, top - bottom - 0.02, 0.012], [0, (top + bottom) / 2, 0])
  for (let i = 1; i < 4; i++)
    p.box('glass-wire', metal, [0.002, top - bottom - 0.025, 0.002], [-ow / 2 + (i * ow) / 4, (top + bottom) / 2, 0.008])
  for (const z of [-0.09, 0.09]) p.beam('pull-handle', metal, [w * 0.3, 0.9, z], [w * 0.3, 1.13, z], 0.014)
  for (const y of [0.25, h / 2, h - 0.25]) p.cylinder('barrel-hinge', metal, 0.025, 0.11, [-w / 2, y, 0])
  p.box('kick-plate', metal, [w - 0.08, 0.18, 0.012], [0, 0.13, 0.046])
  return p.g
}
