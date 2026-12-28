import { sideOf } from '../../../engine/weather/front'
import { stormOutlook } from '../weather-report'
import type { RadioCall } from '../types'

/** Предупреждение о буре. Правда ли это, решает настоящая погода: проверить можно по метеосводке. */
export function stormCall(time: number, night: number): RadioCall {
  const next = stormOutlook(time, 24), caller = 'Наблюдатель с мачты', topic = 'Погода'
  const brief = 'Мачта сорок лет стоит криво, наблюдатель тоже. Сверьте с метеосводкой, она рядом.'
  if (next && night % 3 !== 0)
    return {
      id: `storm:${next.front.id}`, caller, topic, brief,
      lines: [
        { text: 'Говорю коротко, у меня шапку сдувает.' },
        { text: `С ${sideOf(next.front.dirX, next.front.dirZ)} идёт стена. ${next.front.hot ? 'Счётчик на ней трещит. ' : ''}Кто в поле, ищите крышу.`, mark: true },
        { text: 'Шапку сдуло. Конец связи.' },
      ],
      aired: { eff: [{ t: 'rep', f: 'settlers', n: 6 }, { t: 'xp', n: 60 }], news: 'Люди загнали скот и закрыли ставни до бури. На воротах мелом написали: «Спасибо, радио».' },
      cut: { eff: [{ t: 'rep', f: 'settlers', n: -6 }], news: 'Буря застала две бригады в поле. Все живы, но разговаривают с вами хрипло.' },
    }
  return {
    id: `calm:${night}`, caller, topic, brief,
    lines: [
      { text: 'Вижу страшное. Горизонт дрожит.' },
      next ? { text: 'Идёт с востока, прямо от моря! Прячьтесь все на западных склонах!', mark: true } : { text: 'Буря, какой не было! К утру накроет! Бросайте всё и вниз!', mark: true },
      { text: 'А, нет. Это у меня очки. Но вы всё равно прячьтесь.' },
    ],
    ...(next
      ? {
          aired: { eff: [{ t: 'rep', f: 'settlers', n: -6 }], news: `Люди ушли на западные склоны, а буря пришла с ${sideOf(next.front.dirX, next.front.dirZ)}. Песок вытряхивают до сих пор.` },
          cut: { eff: [{ t: 'rep', f: 'settlers', n: 4 }], news: 'Направление вы сверили и прочли в эфир верное. Наблюдателю подарили новые очки.' },
        }
      : {
          aired: { eff: [{ t: 'rep', f: 'settlers', n: -4 }, { t: 'econ', res: 'food', n: 0.08 }], news: 'Посёлок полночи просидел в подвалах зря. Крупу с перепугу скупили всю.' },
          cut: { eff: [{ t: 'rep', f: 'settlers', n: 3 }], news: 'Никто никуда не бежал. Наблюдателю подарили новые очки.' },
        }),
  }
}
