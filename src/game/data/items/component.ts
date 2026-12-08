import { I } from './factory'
import type { Item } from './types'
export const c_scrap: Item = I('c_scrap', 'Металлолом', 'component', 0.5, 4, 'Куски металла. Основа любой экономики.')
export const c_circuit: Item = I('c_circuit', 'Электронные платы', 'component', 0.1, 18, 'Всё ещё ценятся больше золота.')
export const c_chem: Item = I('c_chem', 'Химикаты', 'component', 0.2, 10, 'Реактивы, растворители, кислоты.')
export const c_powder: Item = I('c_powder', 'Порох', 'component', 0.1, 6, 'Ингредиент для боеприпасов.')
export const c_resin: Item = I(
  'c_resin',
  'Смола «Эхо»',
  'component',
  0.15,
  26,
  'Тягучая биомасса из логова мутанта. Держит заряд и заживляет ткань.',
)
