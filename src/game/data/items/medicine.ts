import { I } from './factory'
import type { Item } from './types'
export const m_stim: Item = I('m_stim', 'Стимпак', 'medicine', 0.2, 55, 'Восстанавливает 45 здоровья и останавливает кровотечение.', {
  use: { heal: 45, bleed: true },
})
export const m_bandage: Item = I('m_bandage', 'Бинт', 'medicine', 0.1, 12, 'Останавливает кровотечение, +10 здоровья.', {
  use: { heal: 10, bleed: true },
})
export const m_antibio: Item = I('m_antibio', 'Антибиотик', 'medicine', 0.1, 40, 'Лечит инфекцию.', { use: { infection: true } })
export const m_radaway: Item = I('m_radaway', 'Антирад «Чистка»', 'medicine', 0.3, 60, 'Снижает радиационное облучение на 60.', {
  use: { rad: -60 },
})
export const m_antidote: Item = I(
  'm_antidote',
  'Антидот «Сухой лист»',
  'medicine',
  0.2,
  70,
  'Снимает отравление ядом роевика и останавливает кровотечение.',
  {
    use: { heal: 20, bleed: true },
  },
)
