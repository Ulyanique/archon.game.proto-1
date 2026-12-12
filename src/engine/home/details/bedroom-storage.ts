import { Parts, batchStaticAssembly } from '../../assemblies'
import { enamel, metal } from '../../assemblies/resources'
import { mat } from '../../materials'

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
