import { I } from './factory'
import type { Item } from './types'
export const w_pistol: Item = I(
  'w_pistol',
  'Пистолет «Скарабей»',
  'weapon',
  1.2,
  180,
  'Надёжный 9-мм полуавтомат довоенной сборки. Затвор любит смазку.',
  {
    tags: ['pistol'],
  },
)
export const w_smg: Item = I(
  'w_smg',
  'ПП «Шершень»',
  'weapon',
  2.8,
  420,
  'Скорострельный пистолет-пулемёт. Тратит патроны быстрее, чем вы успеваете о них пожалеть.',
  { tags: ['auto'] },
)
export const w_shotgun: Item = I('w_shotgun', 'Дробовик «Молот»', 'weapon', 3.6, 380, 'Помповый дробовик. Восемь дробин, одно решение.', {
  tags: ['shotgun'],
})
export const w_rifle: Item = I('w_rifle', 'Винтовка «Страж»', 'weapon', 4.1, 560, 'Военная винтовка Хартии. Точная и тяжёлая.', {
  tags: ['rifle'],
})
export const w_sniper: Item = I(
  'w_sniper',
  'Система «Тихая Игла»',
  'weapon',
  5.5,
  1400,
  'Снайперская система с баллистическим вычислителем. Пуля падает — вы это учитываете.',
  { tags: ['sniper'] },
)
export const w_plasma: Item = I(
  'w_plasma',
  'Излучатель «Люмен»',
  'weapon',
  3.2,
  1100,
  'Энергетическое оружие. Медленный сгусток плазмы, не знающий баллистического падения.',
  { tags: ['energy'] },
)
export const w_crowbar: Item = I(
  'w_crowbar',
  'Монтировка',
  'weapon',
  2.2,
  40,
  'Универсальный инструмент: открывает ящики, двери и вопросы.',
  { tags: ['melee'] },
)
export const g_frag: Item = I(
  'g_frag',
  'Осколочная граната',
  'weapon',
  0.6,
  90,
  'Бросается (G). Взрыв толкает всё вокруг по законам импульса.',
  {
    tags: ['throw'],
  },
)
