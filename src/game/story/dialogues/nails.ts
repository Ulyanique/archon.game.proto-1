import { C, END, f, N } from '../helpers'
import { type Dialogue } from '../types'

export const nails: Dialogue = {
  entry: () => (f('nails_hostile') ? 'war' : 'start'),
  nodes: {
    war: N('«Поздно разговаривать.»', [END()]),
    start: N(
      '«О, новое лицо! Лица у меня в долг не просят. Что надо, чужак?»',
      [
        C('Оскар требует 400 кредитов.', 'debt', { if: { q: ['side_debt', 'go'], not: 'debt_paid' } }),
        C('Мне нужна карта допуска «Объект К».', 'key', { if: { not: 'got_key' } }),
        C('Что у вас за банда?', 'who'),
        END(),
      ],
      undefined,
      'Гвоздь',
    ),
    who: N('«Крысы коллектора. Мы не грабим — мы перераспределяем. Нерегулярно и в нашу пользу.»', [C('Понятно.', 'start')]),
    debt: N('Гвоздь смеется. «Оскар? Он мне должен больше!» Он смотрит на вас чуть внимательнее, чем нужно. «Но допустим… убедите меня».', [
      C('Убедить: он вам ещё пригодится. (Речь 55)', 'debt_ok', {
        check: { skill: 'speech', diff: 55, id: 'nails_talk' },
        partial: 'debt_p',
        fail: 'start',
      }),
      C('Запугать: «Вы заплатите — или лагерь станет пеплом».', 'debt_ok', {
        cls: 'threat',
        check: { skill: 'speech', diff: 65, id: 'nails_threat' },
        fail: 'debt_f',
        eff: [{ t: 'rep', f: 'raiders', n: -10 }],
      }),
      C('Я заплачу вместо него. (200 кр.)', 'debt_paid', { cls: 'bribe', if: { money: 200 } }),
      C('Стоп. Это мне ещё нужно обдумать.', 'start'),
    ]),
    debt_ok: N(
      '«Ладно-ладно. 400, так 400. Скажи Дублю: пусть подавится.» Он швыряет мешочек.',
      [C('Приятно иметь дело.', 'start')],
      [
        { t: 'flag', k: 'debt_paid', v: true },
        { t: 'xp', n: 150 },
        { t: 'rep', f: 'raiders', n: 5 },
      ],
    ),
    debt_p: N(
      '«250. И не обсуждается.» Он отсчитывает монеты с видом человека, у которого отрывают палец.',
      [C('Хватит.', 'start')],
      [
        { t: 'flag', k: 'debt_paid', v: true },
        { t: 'xp', n: 80 },
      ],
    ),
    debt_paid: N(
      '«Ты — святой. Или идиот. Скажи Оскару, что мы в расчёте!»',
      [C('Скажу.', 'start')],
      [
        { t: 'money', n: -200 },
        { t: 'flag', k: 'debt_paid', v: true },
        { t: 'rep', f: 'raiders', n: 10 },
      ],
    ),
    debt_f: N(
      'Лицо Гвоздя темнеет. «Крысы! Взять его!»',
      [END('Чёрт.')],
      [
        { t: 'flag', k: 'nails_hostile', v: true },
        { t: 'hostile', npc: 'nails' },
      ],
    ),
    key: N('«Карта? А, вот эта. Подобрал у мёртвого техника на дороге. Продам. 200 кредитов.»', [
      C('Беру.', 'start', {
        if: { money: 200 },
        eff: [
          { t: 'money', n: -200 },
          { t: 'give', id: 'k_archive' },
          { t: 'flag', k: 'got_key', v: true },
          { t: 'quest', id: 'main_power', stage: 'found' },
        ],
      }),
      C('Скажу Оскару, что вы расплатились — а вы мне карту.', 'start', {
        check: { skill: 'speech', diff: 50, id: 'nails_key' },
        if: { flag: 'debt_paid' },
        eff: [
          { t: 'give', id: 'k_archive' },
          { t: 'flag', k: 'got_key', v: true },
        ],
      }),
      C('Передумал.', 'start'),
    ]),
  },
}
