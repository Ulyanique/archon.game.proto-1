import { I } from './factory'
import type { Item } from './types'
export const ar_plates: Item = I(
  'ar_plates',
  'Бронежилет «Бастион»',
  'armor',
  8,
  520,
  'Керамические пластины на тканевой основе. Сопротивление 6.',
  { dr: 6 },
)
export const ar_exo: Item = I('ar_exo', 'Лёгкий каркас Хартии', 'armor', 11, 1300, 'Композитный каркас. Сопротивление 9.', { dr: 9 })
export const ar_plate_carrier: Item = I(
  'ar_plate_carrier',
  'Разгрузка «Скала»',
  'armor',
  6.5,
  460,
  'Лёгкая разгрузка с кевларовыми вставками. Сопротивление 5.',
  { dr: 5 },
)
