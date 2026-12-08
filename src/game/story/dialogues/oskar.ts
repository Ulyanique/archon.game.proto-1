import { C, END, N, nm } from '../helpers'
import { type Dialogue } from '../types'

export const oskar: Dialogue = {
  entry: () => 'start',
  nodes: {
    start: N(
      () => `«${nm()}! Оскар Дубль. Торгую всем, что не прибито. Прибитое — тоже, но дороже. Что вам?»`,
      [
        C('Покажите товар.', undefined, { end: true, eff: [{ t: 'shop', id: 'oskar' }] }),
        C('Я слышал, у вас есть должник.', 'debt', { if: { not: 'debt_started' } }),
        C('Я принёс долговую книгу Гвоздя.', 'ledger', { if: { item: 'q_ledger' } }),
        C('Гвоздь расплатился.', 'paid', { if: { flag: 'debt_paid', not: 'debt_closed' } }),
        C('Откуда у вас столько реле?', 'relay', { if: { flag: 'knows_archive' }, once: 'oskar_relay' }),
        END(),
      ],
      undefined,
      'Оскар',
    ),
    relay: N('«Реле? Два года назад кто-то привёз груз с «Объекта К». Не спрашивайте. Не отвечу.»', [C('Ясно.', 'start')]),
    debt: N(
      '«Гвоздь. Главарь Крыс. Должен мне 400. Лагерь «Ржавая Лампа», к северу. Я бы отправил Тима, но Тим слишком эмоционален. Вернёте деньги — 100 ваши. Принесёте книгу долгов — все 350 и моя вечная неприязнь к конкурентам.»',
      [
        C('Займусь.', 'start', {
          eff: [
            { t: 'quest', id: 'side_debt', stage: 'go' },
            { t: 'flag', k: 'debt_started', v: true },
          ],
        }),
        C('Не интересует.', 'start'),
      ],
    ),
    ledger: N(
      'Он листает страницы с видом хирурга. «Я там тоже есть. Должен ему 12 кредитов. Вот о чём промолчим. Держите 350.»',
      [END('Приятно иметь дело.')],
      [
        { t: 'take', id: 'q_ledger' },
        { t: 'money', n: 350 },
        { t: 'done', id: 'side_debt', outcome: 'ledger' },
        { t: 'flag', k: 'debt_closed', v: true },
        { t: 'rep', f: 'settlers', n: 5 },
      ],
    ),
    paid: N(
      '«Расплатился? Сам Гвоздь? Мир действительно меняется. Вот ваши 100.»',
      [END('Будьте здоровы.')],
      [
        { t: 'money', n: 100 },
        { t: 'done', id: 'side_debt', outcome: 'paid' },
        { t: 'flag', k: 'debt_closed', v: true },
      ],
    ),
  },
}
