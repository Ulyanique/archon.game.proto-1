import { I } from './factory'
import type { Item } from './types'
export const k_archive: Item = I(
  'k_archive',
  'Карта допуска «ОБЪЕКТ К»',
  'key',
  0.1,
  0,
  'Электронный пропуск уровня «технический персонал».',
  { quest: true },
)
export const k_gate: Item = I('k_gate', 'Разрешение на проход (штамп)', 'key', 0.1, 0, 'Печать есть, смысл утрачен.', { quest: true })
