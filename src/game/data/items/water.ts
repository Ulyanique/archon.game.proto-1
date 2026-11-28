import { I } from './factory'
import type { Item } from './types'
export const d_water: Item = I('d_water', 'Бутылка воды', 'water', 0.5, 6, 'Чистая вода. Редкость.', { use: { water: 40 } })
export const d_volt: Item = I('d_volt', 'Газировка «Вольт»', 'water', 0.4, 10, 'Кофеин, сахар и неизвестный элемент. +стамина.', {
  use: { water: 15, stamina: 60, rad: 5 },
})
