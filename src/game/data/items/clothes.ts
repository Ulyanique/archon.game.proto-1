import { I } from './factory'
import type { Item } from './types'
export const ar_jumpsuit: Item = I(
  'ar_jumpsuit',
  'Комбинезон техника',
  'clothes',
  1.5,
  60,
  'Серый комбинезон с карманами. Сопротивление 1.',
  { dr: 1 },
)
export const ar_coat: Item = I('ar_coat', 'Плащ курьера', 'clothes', 2, 120, 'Непромокаемый плащ с отражателями. Сопротивление 2.', {
  dr: 2,
})
