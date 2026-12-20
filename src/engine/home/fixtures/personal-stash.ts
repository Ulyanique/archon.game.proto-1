import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { mat } from '../../materials'

export function buildPersonalStashBox() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  const olive = mat('green')
  // Габариты: ширина 0.92, высота 0.62, глубина 0.54; фасад смотрит в +Z локально.
  p.round('stash-body', olive, [0.9, 0.55, 0.52], [0, 0.295, 0], 0.014)
  p.round('stash-lid', steel, [0.93, 0.072, 0.55], [0, 0.585, 0], 0.012)
  for (const rx of [-0.28, 0, 0.28]) {
    p.box('lid-rib', dark, [0.032, 0.014, 0.48], [rx, 0.625, 0])
  }
  for (const sx of [-0.43, 0.43]) {
    p.box('stash-skid', dark, [0.065, 0.03, 0.5], [sx, 0.015, 0])
    p.box('stash-handle', steel, [0.03, 0.04, 0.18], [sx + Math.sign(sx) * 0.03, 0.36, 0])
    for (const sz of [-0.25, 0.25]) {
      p.box('corner-guard', dark, [0.05, 0.54, 0.05], [sx * 1.01, 0.295, sz])
    }
  }
  p.box('stash-hasp', steel, [0.075, 0.15, 0.03], [0, 0.52, 0.276])
  p.round('stash-padlock', mat('orange'), [0.058, 0.068, 0.032], [0, 0.445, 0.288], 0.008)
  p.ring('padlock-shackle', steel, 0.02, [0, 0.485, 0.286])
  p.box('stash-label', label('ЛИЧНЫЙ ЯЩИК · КВ. 3'), [0.58, 0.12, 0.012], [0, 0.31, 0.268])
  batchStaticAssembly(p.g)
  return p.g
}
