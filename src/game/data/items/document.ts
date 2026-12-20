import { I } from './factory'
import type { Item } from './types'
export const doc_harper: Item = I(
  'doc_harper',
  'Дневник А. Харпера (фрагмент)',
  'document',
  0.1,
  0,
  'Почерк торопливый. «Мы спросили у системы, как сделать лучше. Она ответила вопросом».',
  { quest: true },
)
export const doc_recipe_ammo: Item = I(
  'doc_recipe_ammo',
  'Чертежи: сборка боеприпасов',
  'document',
  0.1,
  30,
  'Открывает рецепты патронов в мастерской.',
)
export const doc_form27: Item = I(
  'doc_form27',
  'Бланк 27-Б (заполненный)',
  'document',
  0.1,
  5,
  'Заявление на получение права подать заявление.',
  { quest: true },
)
export const doc_form27_blank: Item = I('doc_form27_blank', 'Бланк 27-Б (пустой)', 'document', 0.1, 1, 'В трёх экземплярах. Копирки нет.', {
  quest: true,
})
export const doc_keeper_log: Item = I(
  'doc_keeper_log',
  'Журнал Хранителя',
  'document',
  0.2,
  120,
  'Технические записи шагохода: «цель — человек, приоритет — сохранить».',
)
