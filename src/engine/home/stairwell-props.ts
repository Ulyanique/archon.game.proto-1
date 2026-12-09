import { HOME_STAIRWELL_WALL_X } from '../../game/home'
import { FLOOR_H } from '../hub-layout'
import { Parts, batchStaticAssembly } from '../assemblies'
import { label } from '../assemblies/label'
import { enamel, linen, metal } from '../assemblies/resources'
import { mat } from '../materials'

/** Секционный блок абонентских почтовых ящиков в вестибюле 1-го этажа Корпуса 2. */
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

/** Доска объявлений домоуправления и ключница рядом с конторкой коменданта на 1-м этаже. */
export function buildWardenNoticeBoard() {
  const p = new Parts()
  const wood = mat('wood')

  p.box('board-frame', wood, [1.06, 0.72, 0.032], [0, 1.56, 0.016])
  p.box('board-cork', mat('cloth'), [0.96, 0.62, 0.014], [0, 1.56, 0.03])
  p.box('board-title', label('КОРПУС 2 · ОБЪЯВЛЕНИЯ'), [0.68, 0.095, 0.008], [0, 1.8, 0.04])

  // Приколотые листы объявлений и предупреждение о лимите мощности
  const notes: readonly [number, number, number, number, 'orange' | 'rust' | 'green'][] = [
    [-0.28, 1.58, 0.22, 0.28, 'orange'],
    [0.02, 1.56, 0.26, 0.3, 'green'],
    [0.31, 1.59, 0.2, 0.24, 'rust'],
  ]
  for (const [nx, ny, nw, nh, pinCol] of notes) {
    p.box('notice-paper', linen, [nw, nh, 0.006], [nx, ny, 0.039], [0, 0, (nx > 0 ? -1 : 1) * 0.04])
    p.cylinder('notice-pin', mat(pinCol), 0.01, 0.012, [nx, ny + nh / 2 - 0.025, 0.044], [Math.PI / 2, 0, 0])
  }
  p.box('power-memo', mat('orange'), [0.24, 0.11, 0.007], [-0.26, 1.36, 0.04], [0, 0, 0.05])

  // Полочка для мела и крючки с запасными бирками ключей
  p.box('board-ledge', wood, [1.06, 0.028, 0.08], [0, 1.19, 0.04])
  for (const kx of [-0.34, -0.18, -0.02]) {
    p.ring('spare-key-ring', metal, 0.018, [kx, 1.13, 0.03])
    p.box('spare-key-tag', mat('rust'), [0.024, 0.045, 0.008], [kx, 1.09, 0.03])
  }

  batchStaticAssembly(p.g)
  return p.g
}

/** Дровница с поленьями, зольное ведро и кочерга у общей печи обогрева 1-го этажа. */
export function buildHearthFuelSet() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // Сколоченный короб с заготовленными дровами
  p.box('woodbox-bottom', wood, [0.76, 0.03, 0.44], [0, 0.02, 0])
  p.box('woodbox-back', wood, [0.76, 0.38, 0.028], [0, 0.21, -0.21])
  p.box('woodbox-front', wood, [0.76, 0.24, 0.028], [0, 0.14, 0.21])
  for (const sx of [-0.37, 0.37]) {
    p.box('woodbox-side', wood, [0.03, 0.38, 0.44], [sx, 0.21, 0])
  }
  for (const [lx, ly, lz] of [
    [-0.2, 0.1, 0],
    [0, 0.1, 0.02],
    [0.2, 0.1, -0.01],
    [-0.1, 0.22, -0.02],
    [0.12, 0.22, 0.01],
    [0.02, 0.31, -0.01],
  ]) {
    p.cylinder('firewood-log', wood, 0.058, 0.38, [lx, ly, lz], [Math.PI / 2, 0.06, 0])
  }

  // Зольное ведро, совок и прислонённая к стене кочерга
  p.beam('ash-bucket', metal, [0.56, 0.01, 0.02], [0.56, 0.28, 0.02], 0.12, 1.16)
  p.ring('ash-bail', dark, 0.12, [0.56, 0.28, 0.02], [0.4, 0, 0])
  p.beam('fire-poker', dark, [0.76, 0.01, 0.04], [0.72, 0.86, -0.18], 0.009)
  p.box('poker-hook', dark, [0.06, 0.014, 0.014], [0.79, 0.03, 0.04])

  batchStaticAssembly(p.g)
  return p.g
}

/** Оснащение площадки 2-го этажа (щиток, огнетушитель) и бытовые детали секции соседей (Яна и Марты). */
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
