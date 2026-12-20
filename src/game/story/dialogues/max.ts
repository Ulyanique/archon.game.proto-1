import { C, END, N } from '../helpers'
import { type Dialogue } from '../types'

export const max: Dialogue = {
  entry: () => 'start',
  nodes: {
    start: N(
      '«Ик. Я… не пьян. Я просто… пересчитываю землю. Она шатается. О, новичок! Слушай, потерял я посылку. Или она — меня.»',
      [
        C('Что за посылка?', 'pkg', { if: { not: 'package_started' } }),
        C('Я нашёл вашу посылку.', 'found', { if: { item: 'q_package' } }),
        END(),
      ],
      undefined,
      'Макс',
    ),
    pkg: N(
      '«Запечатанная. Для «того, кто больше заплатит». Я оставил её в брошенном фургоне у радио-мачты на западе, там, где станция. Привези — получишь 100. Или вскрой и продай — мне всё равно. Нет, не всё равно!»',
      [
        C('Принесу.', 'start', {
          eff: [
            { t: 'quest', id: 'side_package', stage: 'go' },
            { t: 'flag', k: 'package_started', v: true },
          ],
        }),
        END('Не сейчас.'),
      ],
    ),
    found: N('«Она! Я думал — всё, конец карьере! Вот сто. Нет, давай сто пятьдесят — за моральный ущерб.»', [
      C('Держи сто. И не пей на посту.', undefined, {
        end: true,
        eff: [
          { t: 'take', id: 'q_package' },
          { t: 'money', n: 100 },
          { t: 'done', id: 'side_package', outcome: 'max' },
          { t: 'rep', f: 'settlers', n: 3 },
        ],
      }),
      C('Продам тому, кто больше заплатит — сам.', 'start'),
    ]),
  },
}
