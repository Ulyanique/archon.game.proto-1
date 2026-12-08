import { T, TE } from '../helpers'
import { type TermDef } from '../types'
export const archive_door: TermDef = T(
  'ОБЪЕКТ К · ШЛЮЗ',
  'Контроллер шлюза Гермес-14',
  [TE('d1', 'Статус', 'Шлюз заперт. Причина: «нет причины». Причина отсутствует с 2149 года.')],
  [
    {
      label: 'ОТКРЫТЬ ШЛЮЗ',
      eff: [
        { t: 'flag', k: 'archive_open', v: true },
        { t: 'quest', id: 'main_power', stage: 'inside' },
      ],
      msg: 'Шлюз расходится.',
    },
  ],
  50,
)
