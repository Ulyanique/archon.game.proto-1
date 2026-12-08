import { I } from './factory'
import type { Item } from './types'
export const q_package: Item = I(
  'q_package',
  'Посылка Макса',
  'quest',
  0.8,
  0,
  'Запечатанный пакет. Адресат: «Тому, кто больше заплатит».',
  { quest: true },
)
export const q_ledger: Item = I('q_ledger', 'Долговая книга Гвоздя', 'quest', 0.3, 0, 'Записи долгов. Должен — почти всем.', {
  quest: true,
})
