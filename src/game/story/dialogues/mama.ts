import { C, END, N } from '../helpers'
import { type Dialogue } from '../types'

export const mama: Dialogue = {
  entry: () => 'start',
  nodes: {
    start: N(
      '«Опять кто-то недоеден. Идите сюда, я вас осмотрю. Бесплатно только советы — и те заканчиваются.»',
      [
        C('Покажите товар.', undefined, { end: true, eff: [{ t: 'shop', id: 'mama' }] }),
        C('Подлатайте меня. (30 кр.)', undefined, { end: true, if: { money: 30 }, eff: [{ t: 'money', n: -30 }, { t: 'heal' }] }),
        C('Что слышно?', 'rumor'),
        END(),
      ],
      undefined,
      'Мама Шов',
    ),
    rumor: N(
      '«Слышно, как Кроув ночью репетирует речи. Слышно, как за сараем Талии гудит стена. А я говорю — это не стена, это совесть.»',
      [C('Любопытно.', 'start')],
      [{ t: 'flag', k: 'heard_wall', v: true }],
    ),
  },
}
