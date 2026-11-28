import { I } from './factory'
import type { Item } from './types'
export const e_battery: Item = I('e_battery', 'Аккумулятор', 'electronics', 1.2, 45, 'Ёмкий промышленный аккумулятор.')
export const e_relay: Item = I(
  'e_relay',
  'Реле-стабилизатор',
  'electronics',
  0.4,
  70,
  'Запчасть для высоковольтных систем. Старая, но живая.',
)
export const e_scope: Item = I(
  'e_scope',
  'Баллистический дальномер',
  'electronics',
  0.5,
  190,
  '+8 к Стрелковому оружию и +5 к Наблюдательности.',
  {
    tags: ['bonus:smallArms:8', 'bonus:perception:5'],
  },
)
