import { I } from './factory'
import type { Item } from './types'
export const art_shunt: Item = I(
  'art_shunt',
  'Нейрошунт «Эхо»',
  'artifact',
  0.3,
  800,
  'Интерфейс прямого подключения к вычислительным мозгам. Тёплый на ощупь.',
)
export const art_mira: Item = I(
  'art_mira',
  'Образец «MIRA-7» (запечатан)',
  'artifact',
  1.0,
  0,
  'Контейнер с культурой нейронной ткани. Иногда на нём конденсат — как дыхание.',
  { quest: true },
)
