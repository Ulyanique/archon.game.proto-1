import { G } from '../../store'
import { C, END, f, N, nm } from '../helpers'
import { type Dialogue } from '../types'

export const kira: Dialogue = {
  entry: () => {
    if (G().companion.active) return f('mira_found') && !f('mira_done') ? 'mira_sample' : 'menu'
    return 'meet'
  },
  nodes: {
    meet: N(
      '«Кира Сорокина. Бывший курьер Элеона. Не вздумай называть меня «героем» — у меня аллергия.» Она щурится. «Ты идёшь к Объекту К? Все, кто идёт, уходят зря. Я иду — потому что там моя сестра.»',
      [
        C('Давайте вместе. (Речь 30)', 'join_ok', {
          check: { skill: 'speech', diff: 30, id: 'kira_join' },
          partial: 'join_p',
          fail: 'join_f',
        }),
        C('Мы же коллеги — курьер курьеру.', 'join_ok', { if: { bg: 'courier' } }),
        C('Мне нужен напарник. Сто кредитов.', 'join_ok', { cls: 'bribe', if: { money: 100 }, eff: [{ t: 'money', n: -100 }] }),
        END('Пока нет.'),
      ],
      undefined,
      'Кира',
    ),
    join_ok: N(
      '«Ладно. Но если ты начнёшь убивать всех подряд — я уйду. Это не угроза, это график.»',
      [END('Договорились.')],
      [{ t: 'recruit' }, { t: 'approval', n: 10 }],
    ),
    join_p: N('«Хорошо. Но без громких слов. Я не любительница пафоса.»', [END('Идём.')], [{ t: 'recruit' }]),
    join_f: N('«Нет. Я привыкла работать одна. Но ты не безнадёжен — приходи позже.»', [END('Ладно.')]),
    menu: N(
      () => `«Что скажешь, ${nm()}?»`,
      [
        C('Расскажи о сестре.', 'sister', { if: { not: 'kira_sister' } }),
        C('Жди здесь.', undefined, { end: true, eff: [{ t: 'flag', k: 'kira_wait', v: true }] }),
        C('Следуй за мной.', undefined, { end: true, eff: [{ t: 'flag', k: 'kira_wait', v: false }] }),
        C('Нам пора расстаться.', undefined, { end: true, eff: [{ t: 'dismiss' }] }),
        END('Ничего.'),
      ],
    ),
    sister: N(
      '«Мира. Младшая. Нейробиолог-самоучка. Харпер набирал «добровольцев» для проекта Элеон — тех, чей мозг считался «особенно ёмким». Она не вернулась. Я хочу знать, что осталось.»',
      [
        C('Найдём.', 'menu', {
          eff: [
            { t: 'quest', id: 'comp_kira', stage: 'search' },
            { t: 'flag', k: 'kira_sister', v: true },
            { t: 'approval', n: 5 },
          ],
        }),
        C('Люди не возвращаются из таких мест.', 'menu', {
          eff: [
            { t: 'flag', k: 'kira_sister', v: true },
            { t: 'approval', n: -10 },
            { t: 'quest', id: 'comp_kira', stage: 'search' },
          ],
        }),
      ],
    ),
    mira_sample: N(
      'Кира смотрит на запечатанный контейнер. Конденсат на стекле собирается в капли. «Это она. Не знаю как — но это она. Что мне делать?»',
      [
        C('Оставь себе. Она — твоя семья.', 'menu', {
          eff: [
            { t: 'flag', k: 'mira_done', v: true },
            { t: 'approval', n: 30 },
            { t: 'take', id: 'art_mira' },
            { t: 'done', id: 'comp_kira', outcome: 'keep' },
            { t: 'xp', n: 300 },
          ],
        }),
        C('Нужно подключить образец к шунту — вдруг она ответит. (Наука 55)', 'menu', {
          cls: 'tech',
          if: { item: 'art_shunt' },
          check: { skill: 'science', diff: 55, id: 'kira_shunt' },
          next: 'shunt',
          fail: 'shunt_f',
        }),
        C('Это просто ткань, Кира.', 'menu', {
          eff: [
            { t: 'flag', k: 'mira_done', v: true },
            { t: 'approval', n: -35 },
            { t: 'done', id: 'comp_kira', outcome: 'cold' },
          ],
        }),
      ],
    ),
    shunt: N(
      'Контейнер оживает: строка текста на мини-экране. «Кира, не ищи меня. Я там, где тихо. Здесь тепло и очень много чисел. Это не страшно. Это красиво.» Кира долго молчит. «…Спасибо. Это достаточно».',
      [C('Береги её.', 'menu')],
      [
        { t: 'flag', k: 'mira_done', v: true },
        { t: 'approval', n: 40 },
        { t: 'done', id: 'comp_kira', outcome: 'contact' },
        { t: 'xp', n: 400 },
      ],
    ),
    shunt_f: N(
      'Шунт искрит. Образец замирает. «Что ты наделал?!» — вскрикивает Кира.',
      [C('Прости.', 'menu')],
      [{ t: 'approval', n: -20 }],
    ),
  },
}
