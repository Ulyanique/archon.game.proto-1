import { HOME_STAIRWELL_WALL_X } from '../../game/home'
import { Parts, batchStaticAssembly } from '../assemblies'
import { enamel, linen, metal } from '../assemblies/resources'
import { mat } from '../materials'

/** Детализация кухонной плиты Квартиры №3: духовка со смотровым окном, ручки конфорок, сковорода и стык с вытяжкой. */
export function buildStoveDetails() {
  const p = new Parts()
  const dark = mat('dark')

  // Переходной патрубок от штатной трубы печи (0.2, 1.45, -0.25) вплотную в зонт вытяжки (y = 1.62)
  p.cylinder('flue-extension', metal, 0.06, 0.22, [0.2, 1.54, -0.25])
  p.cylinder('flue-hood-collar', dark, 0.085, 0.028, [0.2, 1.61, -0.25])

  // Панель управления с поворотными переключателями и индикатором сети (фасад +Z)
  p.box('control-fascia', enamel, [0.76, 0.11, 0.02], [0, 0.81, 0.355])
  for (const kx of [-0.26, -0.12, 0.12, 0.26]) {
    p.cylinder('burner-knob-base', dark, 0.02, 0.014, [kx, 0.81, 0.37], [Math.PI / 2, 0, 0])
    p.box('burner-knob-grip', metal, [0.008, 0.028, 0.016], [kx, 0.81, 0.38])
  }
  p.cylinder('power-lamp', mat('orange'), 0.01, 0.012, [0, 0.81, 0.37], [Math.PI / 2, 0, 0])

  // Дверца духового шкафа с жаропрочным стеклом, термометром и хромированной ручкой
  p.round('oven-door', dark, [0.68, 0.5, 0.026], [0, 0.44, 0.362], 0.012)
  p.box('oven-window-frame', metal, [0.5, 0.28, 0.012], [0, 0.43, 0.374])
  p.box('oven-window-glass', mat('glass'), [0.44, 0.22, 0.008], [0, 0.43, 0.379])
  p.ring('oven-thermometer', metal, 0.024, [0, 0.51, 0.381])
  p.box('oven-handle-bar', metal, [0.56, 0.022, 0.022], [0, 0.64, 0.402])
  for (const hx of [-0.22, 0.22]) {
    p.box('oven-handle-post', dark, [0.024, 0.024, 0.034], [hx, 0.64, 0.382])
  }
  p.box('warming-drawer', dark, [0.68, 0.11, 0.02], [0, 0.11, 0.358])

  // Чугунная сковорода с деревянной ручкой на передней конфорке
  p.cylinder('skillet-pan', dark, 0.13, 0.036, [-0.17, 0.988, 0.14])
  p.cylinder('skillet-inner', mat('rubber'), 0.115, 0.012, [-0.17, 1.004, 0.14])
  p.beam('skillet-handle', mat('wood'), [-0.06, 1.0, 0.18], [0.09, 1.02, 0.24], 0.014)

  batchStaticAssembly(p.g)
  return p.g
}

/** Домашнее убранство кровати игрока: деревянные спинки, простыня, вторая подушка, плед и тапочки. */
export function buildBedDetails() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // Деревянное изголовье (-Z) и изножье (+Z) с угловыми стойками
  p.round('headboard-panel', wood, [0.94, 0.56, 0.042], [0, 0.76, -0.99], 0.014)
  p.box('headboard-cap', dark, [0.98, 0.036, 0.056], [0, 1.05, -0.99])
  for (const sx of [-0.45, 0.45]) {
    p.box('headboard-post', wood, [0.055, 1.06, 0.055], [sx, 0.53, -0.99])
    p.box('footboard-post', wood, [0.052, 0.68, 0.052], [sx, 0.34, 0.99])
  }
  p.round('footboard-panel', wood, [0.92, 0.26, 0.036], [0, 0.52, 0.99], 0.012)

  // Отворот чистой простыни, вторая мягкая подушка и сложенный шерстяной плед в ногах
  p.round('sheet-fold', linen, [0.85, 0.036, 0.24], [0, 0.712, -0.15], 0.012)
  p.round('pillow-top', linen, [0.5, 0.1, 0.28], [0.05, 0.745, -0.68], 0.035)
  p.round('foot-blanket', mat('rust'), [0.86, 0.055, 0.36], [0, 0.73, 0.72], 0.02)

  // Домашние тапочки у северного края кровати
  for (const tz of [-0.14, 0.04]) {
    p.round('bed-slipper-sole', mat('cloth'), [0.21, 0.022, 0.086], [0.58, 0.012, tz], 0.008)
    p.round('bed-slipper-top', mat('orange'), [0.1, 0.03, 0.082], [0.55, 0.028, tz], 0.01)
  }

  batchStaticAssembly(p.g)
  return p.g
}

/** Обжитое наполнение стеллажа shelf в спальне и верхних полок платяного шкафа lockerbank. */
export function buildBedroomStorageDetails() {
  const p = new Parts()
  const wood = mat('wood')
  const dark = mat('dark')

  // 1) Стеллаж shelf стоит в (-19.08, HOME_FLOOR_Y, 21.48, ry = 0); верхняя полка на y = 1.165, стойки до y = 1.70
  const sx = -19.08
  const sz = 21.48
  p.round('shelf-wood-top', wood, [1.64, 0.034, 0.44], [sx, 1.717, sz], 0.008)
  // Ряд книг разного формата с металлическим книгодержателем на верхней полке
  const books: readonly [number, number, number, 'rust' | 'green' | 'orange' | 'dark' | 'cloth'][] = [
    [-0.64, 0.22, 0.038, 'rust'],
    [-0.595, 0.24, 0.042, 'dark'],
    [-0.55, 0.2, 0.034, 'green'],
    [-0.51, 0.23, 0.038, 'orange'],
    [-0.465, 0.25, 0.044, 'cloth'],
    [-0.418, 0.21, 0.036, 'rust'],
  ]
  for (const [bx, bh, bt, col] of books) {
    p.box('shelf-book', mat(col), [bt, bh, 0.19], [sx + bx, 1.165 + bh / 2, sz + 0.01])
  }
  p.box('bookend', metal, [0.012, 0.16, 0.16], [sx - 0.39, 1.245, sz + 0.01])

  // Белая аптечка первой помощи с крестом
  p.round('medkit-case', enamel, [0.24, 0.16, 0.18], [sx - 0.14, 1.245, sz + 0.02], 0.018)
  p.box('medkit-cross-h', mat('orange'), [0.075, 0.022, 0.008], [sx - 0.14, 1.25, sz + 0.112])
  p.box('medkit-cross-v', mat('orange'), [0.022, 0.075, 0.008], [sx - 0.14, 1.25, sz + 0.112])
  p.box('medkit-latch', metal, [0.08, 0.02, 0.014], [sx - 0.14, 1.325, sz + 0.08])

  // Ящичек с инструментами и аккумуляторный аварийный фонарь
  p.round('tool-caddy', metal, [0.3, 0.13, 0.19], [sx + 0.22, 1.23, sz + 0.01], 0.01)
  p.beam('tool-caddy-handle', dark, [sx + 0.08, 1.31, sz + 0.01], [sx + 0.36, 1.31, sz + 0.01], 0.01)
  p.cylinder('lantern-base', dark, 0.065, 0.05, [sx + 0.56, 1.19, sz + 0.02])
  p.cylinder('lantern-glass', mat('glass'), 0.052, 0.13, [sx + 0.56, 1.28, sz + 0.02])
  p.cylinder('lantern-cap', mat('orange'), 0.068, 0.03, [sx + 0.56, 1.36, sz + 0.02])
  p.ring('lantern-bail', metal, 0.065, [sx + 0.56, 1.38, sz + 0.02])

  // Коробка архива и скатка одеяла на крышке стеллажа (y = 1.734)
  p.box('top-archive-box', mat('cloth'), [0.42, 0.22, 0.3], [sx - 0.38, 1.845, sz - 0.02], [0, 0.05, 0])
  p.box('top-archive-lid', wood, [0.44, 0.03, 0.32], [sx - 0.38, 1.96, sz - 0.02], [0, 0.05, 0])
  p.cylinder('spare-bedroll', mat('green'), 0.11, 0.56, [sx + 0.32, 1.845, sz], [0, 0, Math.PI / 2])

  // 2) Платяной шкаф lockerbank стоит в (-21.58, HOME_FLOOR_Y + 0.012, 22.55, ry = +π/2)
  // При ry = +π/2 фасад шкафа смотрит на восток (+X = -21.58 + 0.26 = -21.32), крыша на y = 1.912
  const lx = -21.58
  const lz = 22.55
  for (const dz of [-0.62, 0, 0.62]) {
    p.box('locker-handle', metal, [0.024, 0.14, 0.02], [lx + 0.265, 1.02, lz + dz - 0.18])
    for (let v = 0; v < 3; v++) {
      p.box('locker-louver', dark, [0.01, 0.014, 0.22], [lx + 0.256, 1.66 + v * 0.04, lz + dz])
    }
  }
  // Дорожный чемодан с ремнями и коробка на крыше шкафа
  p.round('suitcase-body', mat('rust'), [0.42, 0.2, 0.66], [lx - 0.02, 2.015, lz - 0.32], 0.022)
  for (const szOff of [-0.5, -0.14]) {
    p.box('suitcase-strap', dark, [0.44, 0.215, 0.032], [lx - 0.02, 2.015, lz + szOff])
  }
  p.box('wardrobe-top-box', wood, [0.38, 0.24, 0.48], [lx, 2.032, lz + 0.42], [0, -0.06, 0])

  batchStaticAssembly(p.g)
  return p.g
}

/** Инженерные сети Квартиры №3: стояки/подводки к 4 радиаторам, потолочная проводка, розетки и настенные часы. */
export function buildApartmentUtilities() {
  const p = new Parts()
  const dark = mat('dark')

  // 1) Стояки и подводки к 4 чугунным радиаторам квартиры (коллекторы радиатора на y = 0.16 и y = 0.62)
  const addRadRiser = (rx: number, rz: number, mx: number, mz: number) => {
    p.beam('heat-riser', metal, [rx, 0, rz], [rx, 3.18, rz], 0.014)
    p.beam('heat-feed-top', metal, [rx, 0.62, rz], [mx, 0.62, mz], 0.012)
    p.beam('heat-return-low', metal, [rx, 0.16, rz], [mx, 0.16, mz], 0.012)
    p.cylinder('floor-collar', dark, 0.028, 0.02, [rx, 0.02, rz])
    p.cylinder('ceil-collar', dark, 0.028, 0.02, [rx, 3.17, rz])
  }
  // Северное окно (-20.88, 21.40, ry=0) → стояк правее портьеры x = -19.82, коллектор x = -20.24
  addRadRiser(-19.82, 21.28, -20.24, 21.4)
  // Южное окно (-21.40, 30.60, ry=0) → стояк восточнее портьеры x = -20.34, коллектор x = -20.76
  addRadRiser(-20.34, 30.72, -20.76, 30.6)
  // Восточные окна (-18.40, 23.40 и 28.60, ry=+π/2) → стояки севернее портьер в z - 1.06, коллекторы в z - 0.64
  addRadRiser(-18.28, 22.34, -18.4, 22.76)
  addRadRiser(-18.28, 27.54, -18.4, 27.96)

  // 2) Открытая стальная трубка электропроводки по потолку (y = 3.175) от узла над выключателем к обеим люстрам
  const wX = HOME_STAIRWELL_WALL_X + 0.11 // -24.11
  const ceilY = 3.174
  p.beam('ceil-conduit-entry', metal, [wX, ceilY, 28.87], [-22.9, ceilY, 28.87], 0.008)
  p.beam('ceil-conduit-lamp1', metal, [-22.9, ceilY, 28.87], [-22.9, ceilY, 28.2], 0.008)
  p.beam('ceil-conduit-main', metal, [-22.9, ceilY, 28.2], [-20.2, ceilY, 28.2], 0.008)
  p.beam('ceil-conduit-lamp2', metal, [-20.2, ceilY, 28.2], [-20.2, ceilY, 25.6], 0.008)
  p.cylinder('ceil-junction', enamel, 0.045, 0.022, [-22.9, ceilY - 0.008, 28.87])
  p.cylinder('ceiling-rose-1', dark, 0.075, 0.024, [-22.9, ceilY - 0.008, 28.2])
  p.cylinder('ceiling-rose-2', dark, 0.075, 0.024, [-20.2, ceilY - 0.008, 25.6])

  // 3) Настенные электрические розетки с подключёнными вилками и трубками ввода до потолка
  const addSocket = (sx: number, sy: number, sz: number, faceX: number) => {
    p.round('wall-socket', enamel, [0.018, 0.082, 0.082], [sx, sy, sz], 0.006)
    p.cylinder('socket-plug', dark, 0.018, 0.022, [sx + faceX * 0.014, sy, sz], [0, 0, Math.PI / 2])
    p.beam('socket-riser', metal, [sx, sy + 0.04, sz], [sx, 3.17, sz], 0.006)
    p.cylinder('socket-ceil- gland', dark, 0.018, 0.018, [sx, 3.17, sz])
  }
  addSocket(wX + 0.008, 0.42, 24.36, 1)
  addSocket(wX + 0.008, 0.42, 27.62, 1)
  addSocket(-18.23, 0.38, 29.52, -1)

  // Шнур настольной лампы по столешнице/ножке и полу до западной розетки у северного края стола.
  p.beam('table-lamp-cord-on-table', dark, [-22.28, 7.35, 27.05], [-22.42, 7.28, 27.22], 0.006)
  p.beam('table-lamp-cord-drop', dark, [-22.42, 7.28, 27.22], [-22.42, 6.49, 27.22], 0.006)
  p.beam('table-lamp-cord-floor-a', dark, [-22.42, 6.49, 27.22], [-23.2, 6.49, 27.22], 0.006)
  p.beam('table-lamp-cord-floor-b', dark, [-23.2, 6.49, 27.22], [-24.08, 6.49, 27.62], 0.006)
  p.beam('table-lamp-cord-to-socket', dark, [-24.08, 6.49, 27.62], [-24.08, 6.82, 27.62], 0.006)

  // 4) Круглые настенные часы со стрелками на 09:30 над простенком у санузла (x = -22.28, z = 24.13)
  const cx = -22.28
  const cy = 2.22
  const cz = 24.132
  p.cylinder('clock-case', dark, 0.175, 0.036, [cx, cy, cz], [Math.PI / 2, 0, 0])
  p.cylinder('clock-face', linen, 0.155, 0.012, [cx, cy, cz + 0.015], [Math.PI / 2, 0, 0])
  p.ring('clock-bezel', metal, 0.165, [cx, cy, cz + 0.02])
  for (let h = 0; h < 12; h++) {
    const a = (h * Math.PI) / 6
    p.box('clock-tick', dark, [0.008, 0.022, 0.006], [cx + Math.sin(a) * 0.128, cy + Math.cos(a) * 0.128, cz + 0.023], [0, 0, -a])
  }
  // Малая стрелка на 9 часах (-X), минутная на 6 часах (-Y) → 09:30!
  p.box('clock-hour-hand', dark, [0.085, 0.012, 0.008], [cx - 0.038, cy + 0.008, cz + 0.026], [0, 0, -0.22])
  p.box('clock-min-hand', dark, [0.01, 0.115, 0.008], [cx, cy - 0.05, cz + 0.028])
  p.cylinder('clock-pin', mat('orange'), 0.012, 0.012, [cx, cy, cz + 0.028], [Math.PI / 2, 0, 0])

  batchStaticAssembly(p.g)
  return p.g
}

/** Yan's fitter/electrician bench accessories, grouped in the same orientation as the second-floor table. */
export function buildJanBenchDetails() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  // Two threaded riser couplings, a pipe wrench, multimeter and porcelain fuses on the tabletop.
  for (const x of [-0.48, 0.48]) {
    p.cylinder('riser-union', steel, 0.052, 0.13, [x, 0.86, -0.22], [Math.PI / 2, 0, 0])
    p.ring('union-thread', dark, 0.047, [x, 0.86, -0.15], [Math.PI / 2, 0, 0])
  }
  p.beam('pipe-wrench-handle', dark, [-0.34, 0.84, 0.12], [0.2, 0.84, 0.12], 0.018)
  p.box('pipe-wrench-jaw', steel, [0.16, 0.05, 0.045], [0.24, 0.86, 0.12], [0, 0, -0.3])
  p.round('multimeter-body', dark, [0.19, 0.12, 0.13], [-0.28, 0.86, 0.2], 0.012)
  p.box('multimeter-screen', mat('green'), [0.11, 0.045, 0.008], [-0.28, 0.88, 0.27])
  for (let i = 0; i < 3; i++) p.cylinder('porcelain-fuse', enamel, 0.03, 0.13, [0.02 + i * 0.12, 0.85, -0.26], [Math.PI / 2, 0, 0])
  p.box('riser-diagram', linen, [0.42, 0.012, 0.28], [0.42, 0.84, 0.2], [0, 0.06, 0])
  p.beam('diagram-line-a', mat('orange'), [0.28, 0.853, 0.18], [0.48, 0.853, 0.18], 0.004)
  p.beam('diagram-line-b', mat('green'), [0.38, 0.853, 0.08], [0.38, 0.853, 0.32], 0.004)
  batchStaticAssembly(p.g)
  return p.g
}

/** A lived-in bed for Marta: pillow, folded wool blanket and a small tea/book ledge. */
export function buildMartaBedDetails() {
  const p = new Parts()
  const wood = mat('wood')
  p.round('marta-pillow', linen, [0.64, 0.1, 0.38], [0, 0.66, -0.68], 0.035)
  p.round('marta-quilt', mat('rust'), [0.78, 0.065, 0.92], [0, 0.68, 0.33], 0.025)
  p.box('marta-bedside-ledge', wood, [0.48, 0.035, 0.2], [0.78, 0.78, -0.28])
  p.cylinder('marta-tea-glass', enamel, 0.035, 0.09, [0.68, 0.84, -0.28])
  p.box('marta-folded-papers', mat('green'), [0.16, 0.025, 0.12], [0.88, 0.81, -0.28], [0, -0.12, 0])
  batchStaticAssembly(p.g)
  return p.g
}

/** Soft chair pads with ties, carved back slats and a casually draped work shirt. */
export function buildDiningChairDress() {
  const p = new Parts()
  const cloth = mat('cloth')
  const wood = mat('wood')
  p.round('chair-seat-cushion', cloth, [0.4, 0.055, 0.39], [0, 0.504, 0], 0.035)
  for (const x of [-0.16, 0.16]) {
    p.beam('cushion-tie', mat('rust'), [x, 0.49, -0.16], [x, 0.43, -0.25], 0.008)
    p.box('chair-back-wood-inlay', wood, [0.38, 0.055, 0.032], [0, 0.76, -0.17])
  }
  p.round('draped-home-shirt', mat('green'), [0.31, 0.16, 0.055], [0.15, 0.58, -0.2], 0.02)
  p.box('shirt-sleeve', mat('green'), [0.18, 0.055, 0.065], [0.31, 0.53, -0.17], [0, 0, -0.22])
  batchStaticAssembly(p.g)
  return p.g
}

/** Ilya Tomin's hand-made listening screwdriver and a frequency card beside the north-east heating riser. */
export function buildTominListeningShelf() {
  const p = new Parts()
  const wood = mat('wood')
  const steel = mat('metal')
  p.box('tomin-shelf', wood, [0.58, 0.04, 0.22], [-18.52, 1.05, 27.56])
  p.beam('listening-screwdriver-shaft', steel, [-18.68, 1.1, 27.56], [-18.4, 1.1, 27.56], 0.009)
  p.cylinder('listening-screwdriver-handle', mat('rust'), 0.034, 0.11, [-18.73, 1.1, 27.56], [0, 0, Math.PI / 2])
  p.box('frequency-card', linen, [0.22, 0.14, 0.006], [-18.38, 1.13, 27.57], [0, 0, -0.08])
  p.box('frequency-ink-line', mat('orange'), [0.15, 0.008, 0.008], [-18.38, 1.14, 27.575], [0, 0, -0.08])
  batchStaticAssembly(p.g)
  return p.g
}


/** Small domestic traces at the north window: a watering can and an outdoor spirit thermometer. */
export function buildApartmentWindowOdds() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  p.round('watering-can-body', enamel, [0.22, 0.2, 0.34], [-20.42, 6.53, 21.93], 0.025)
  p.cylinder('watering-can-neck', steel, 0.055, 0.11, [-20.42, 6.67, 21.78], [Math.PI / 2, 0, 0])
  p.beam('watering-can-spout', steel, [-20.42, 6.66, 21.78], [-20.55, 6.73, 21.62], 0.022)
  p.ring('watering-can-handle', steel, 0.085, [-20.42, 6.69, 22.08], [Math.PI / 2, 0, 0])
  // Mounted on the inside of the north window jamb; the red alcohol column remains visible in silhouette.
  p.box('spirit-thermometer-back', mat('wood'), [0.07, 0.46, 0.026], [-20.84, 7.56, 21.31])
  p.box('spirit-thermometer-glass', mat('glass'), [0.034, 0.38, 0.018], [-20.84, 7.56, 21.33])
  p.box('spirit-thermometer-fluid', mat('orange'), [0.008, 0.17, 0.01], [-20.84, 7.46, 21.343])
  for (let i = 0; i < 5; i++) p.box('thermometer-tick', dark, [0.018, 0.006, 0.006], [-20.84, 7.42 + i * 0.07, 21.347])
  batchStaticAssembly(p.g)
  return p.g
}
