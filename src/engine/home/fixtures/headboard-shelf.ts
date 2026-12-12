import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { mat } from '../../materials'

export function buildHeadboardShelf() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  const wood = mat('wood')
  p.box('home-plate-back', dark, [0.68, 0.18, 0.025], [0, 0.28, 0])
  p.box('home-plate-label', label('КВАРТИРА 3 · ЛИЧНОЕ ЖИЛЬЁ'), [0.62, 0.13, 0.012], [0, 0.28, 0.018])
  p.round('bedside-shelf', wood, [0.62, 0.032, 0.2], [0, 0, 0.09], 0.008)
  p.box('shelf-bracket-l', steel, [0.025, 0.13, 0.16], [-0.24, -0.065, 0.08])
  p.box('shelf-bracket-r', steel, [0.025, 0.13, 0.16], [0.24, -0.065, 0.08])
  p.cylinder('tin-mug', steel, 0.042, 0.09, [-0.18, 0.06, 0.1])
  p.box('logbook', mat('orange'), [0.16, 0.03, 0.12], [0.15, 0.032, 0.1], [0, 0.18, 0])
  // Механический будильник со циферблатом и звонковыми чашечками
  p.cylinder('alarm-body', dark, 0.048, 0.034, [-0.02, 0.065, 0.09], [Math.PI / 2, 0, 0])
  p.cylinder('alarm-face', mat('cloth'), 0.04, 0.008, [-0.02, 0.065, 0.106], [Math.PI / 2, 0, 0])
  p.cylinder('alarm-bell-l', steel, 0.018, 0.012, [-0.052, 0.112, 0.09], [0, 0, 0.5])
  p.cylinder('alarm-bell-r', steel, 0.018, 0.012, [0.012, 0.112, 0.09], [0, 0, -0.5])
  // Настенное бра для чтения с конусным плафоном и шнурком выключателя справа от полки
  p.cylinder('sconce-plate', dark, 0.046, 0.018, [0.44, 0.18, 0.01], [Math.PI / 2, 0, 0])
  p.beam('sconce-arm', steel, [0.44, 0.18, 0.015], [0.44, 0.24, 0.14], 0.008)
  p.beam('sconce-shade', mat('cloth'), [0.44, 0.15, 0.14], [0.44, 0.25, 0.14], 0.072, 0.42)
  p.beam('sconce-pull-cord', steel, [0.44, 0.14, 0.03], [0.44, -0.04, 0.03], 0.003)
  p.cylinder('sconce-pull-bead', mat('orange'), 0.009, 0.02, [0.44, -0.05, 0.03])
  batchStaticAssembly(p.g)
  return p.g
}
