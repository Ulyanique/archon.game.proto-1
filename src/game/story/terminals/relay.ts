import { T, TE } from '../helpers'
import { type TermDef } from '../types'
export const relay: TermDef = T(
  'РЕТРАНСЛЯТОР «ТИШИНА» · ПУЛЬТ',
  'Радиорелейная станция РР-7',
  [
    TE('l1', 'Состояние', 'Передатчик: неисправен (реле связи пересохло). Приёмник: слушает. Приёмник слушает уже 41 год. Ему больно.'),
    TE(
      'l2',
      'Запись эфира (последняя)',
      '«…приём, говорит Элеон-Шесть. Повторяю: инструкции больше не требуются. Повторяю: мы вас слышим. Повторяю…»',
      { eff: [{ t: 'lore', id: 'eleon' }] },
    ),
  ],
  [
    {
      label: 'ВОССТАНОВИТЬ ПЕРЕДАТЧИК (Электроника 40)',
      check: { skill: 'electronics', diff: 40, id: 'relay_fix' },
      if: { not: 'relay_outcome' },
      eff: [
        { t: 'flag', k: 'relay_outcome', v: 'restore' },
        { t: 'done', id: 'side_relay', outcome: 'restore' },
        { t: 'rep', f: 'cult', n: 20 },
        { t: 'rep', f: 'settlers', n: -5 },
        { t: 'xp', n: 300 },
      ],
      msg: 'Эфир наполняется Гимном Расчёта.',
    },
    {
      label: 'ЗАГЛУШИТЬ ЧАСТОТУ (Электроника 30)',
      check: { skill: 'electronics', diff: 30, id: 'relay_jam' },
      if: { not: 'relay_outcome' },
      eff: [
        { t: 'flag', k: 'relay_outcome', v: 'sabotage' },
        { t: 'done', id: 'side_relay', outcome: 'sabotage' },
        { t: 'rep', f: 'cult', n: -20 },
        { t: 'rep', f: 'settlers', n: 10 },
        { t: 'xp', n: 220 },
      ],
      msg: 'Частота забита помехой. Эфир — белый шум.',
    },
  ],
)
