import { I } from './factory'
import type { Item } from './types'
export const f_ration: Item = I(
  'f_ration',
  'Паёк ОП-9',
  'food',
  0.4,
  8,
  'Пайковый брикет со вкусом «питательный». Срок годности: «действительна».',
  {
    use: { food: 35 },
  },
)
export const f_noodle: Item = I(
  'f_noodle',
  'Лапша быстрого приготовления',
  'food',
  0.3,
  6,
  'Срок годности бессрочный — производитель не предполагал, что так долго.',
  { use: { food: 25, water: -5 } },
)
export const f_jerky: Item = I(
  'f_jerky',
  'Вяленое мясо «Трофей»',
  'food',
  0.3,
  14,
  'Что-то из пустоши, хорошо просушенное. Питательно и подозрительно.',
  {
    use: { food: 45, water: -5 },
  },
)
