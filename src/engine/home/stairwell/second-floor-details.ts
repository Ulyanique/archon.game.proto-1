import { HOME_STAIRWELL_WALL_X } from '../../../game/home'
import { FLOOR_H } from '../../hub-layout'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { label } from '../../assemblies/label'
import { enamel, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

export function buildSecondFloorDetails() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  const y2 = FLOOR_H
  const wallFace = HOME_STAIRWELL_WALL_X - 0.102

  // 1) Электрощиток секции №2 на площадке 2-го этажа (севернее двери apt2, z = 22.85)
  const mz = 22.85
  p.box('f2-meter-box', enamel, [0.13, 0.48, 0.38], [wallFace - 0.065, y2 + 1.48, mz])
  p.box('f2-meter-door', metal, [0.016, 0.42, 0.34], [wallFace - 0.134, y2 + 1.48, mz])
  p.box('f2-meter-glass', mat('glass'), [0.012, 0.1, 0.16], [wallFace - 0.14, y2 + 1.54, mz])
  p.box('f2-meter-plate', label('СЧЁТЧИК · СЕКЦИЯ 2'), [0.3, 0.056, 0.008], [wallFace - 0.144, y2 + 1.65, mz], [0, -Math.PI / 2, 0])
  p.beam('f2-meter-conduit', metal, [wallFace - 0.03, y2 + 1.72, mz], [wallFace - 0.03, y2 + 2.94, mz], 0.013)

  // Пожарный огнетушитель в настенном кронштейне на площадке 2-го этажа (южнее двери, z = 26.25)
  const fz = 26.25
  p.box('ext-bracket', dark, [0.03, 0.28, 0.14], [wallFace - 0.015, y2 + 1.24, fz])
  p.cylinder('ext-cylinder', mat('orange'), 0.075, 0.44, [wallFace - 0.095, y2 + 1.22, fz])
  p.cylinder('ext-neck', dark, 0.026, 0.06, [wallFace - 0.095, y2 + 1.46, fz])
  p.box('ext-lever', metal, [0.02, 0.02, 0.11], [wallFace - 0.095, y2 + 1.5, fz + 0.03], [-0.2, 0, 0])
  p.beam('ext-horn', dark, [wallFace - 0.095, y2 + 1.45, fz - 0.03], [wallFace - 0.095, y2 + 1.18, fz - 0.12], 0.014, 2.1)
  p.box('ext-sign', label('ОГНЕТУШИТЕЛЬ · 01'), [0.24, 0.055, 0.008], [wallFace - 0.012, y2 + 1.64, fz], [0, -Math.PI / 2, 0])

  // 2) Внутри секции 2-го этажа: тумбочка между кроватями Марты и Яна (-18.52, z = 24.55)
  const fy = y2 + 0.012
  p.round('f2-nightstand', wood, [0.42, 0.52, 0.44], [-18.52, fy + 0.26, 24.55], 0.012)
  p.box('f2-nightstand-drawer', dark, [0.016, 0.14, 0.36], [-18.735, fy + 0.4, 24.55])
  p.cylinder('f2-mug', enamel, 0.038, 0.08, [-18.52, fy + 0.56, 24.46])
  p.box('f2-book', mat('green'), [0.18, 0.03, 0.14], [-18.5, fy + 0.535, 24.64], [0, 0.15, 0])

  // Бухта линейного кабеля Яна Вебера рядом с его ящиком деталей и зеркало над раковиной секции
  p.cylinder('cable-spool-flange-a', wood, 0.2, 0.024, [-18.58, fy + 0.2, 27.34], [0, 0, Math.PI / 2])
  p.cylinder('cable-spool-flange-b', wood, 0.2, 0.024, [-18.38, fy + 0.2, 27.34], [0, 0, Math.PI / 2])
  p.cylinder('cable-coil', dark, 0.15, 0.18, [-18.48, fy + 0.2, 27.34], [0, 0, Math.PI / 2])
  p.box('f2-sink-mirror', metal, [0.44, 0.54, 0.02], [-23.1, fy + 1.38, 30.76])
  p.box('f2-sink-glass', mat('glass'), [0.38, 0.48, 0.01], [-23.1, fy + 1.38, 30.748])
  p.box('f2-towel', mat('cloth'), [0.22, 0.38, 0.03], [-22.62, fy + 1.06, 30.75])

  // Монтёрская спецовка и каска на крючках у шкафчиков 2-го этажа
  p.round('yan-work-vest', mat('orange'), [0.09, 0.58, 0.32], [-24.04, fy + 1.24, 29.15], 0.02)
  p.cylinder('yan-hardhat', mat('orange'), 0.12, 0.1, [-23.84, fy + 1.96, 28.25])

  batchStaticAssembly(p.g)
  return p.g
}
