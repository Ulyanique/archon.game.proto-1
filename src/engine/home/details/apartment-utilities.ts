import { HOME_STAIRWELL_WALL_X } from '../../../game/home'
import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, linen, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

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
