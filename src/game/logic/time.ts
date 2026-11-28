import { G, useGame } from '../store'
import { applyEffect } from './effects'
import { setFlag } from './flags'
import { hasPerk } from './progression'

// ───── мир: время и симуляция ─────
export function advanceTime(dtHours: number) {
  const s = G()
  const t0 = s.time
  const t1 = t0 + dtHours
  const patch: any = { time: t1 }
  const k = s.settings.survival === 0 ? 0 : s.settings.survival === 1 ? 1 : 2
  const surv = hasPerk('survivor') ? 0.7 : 1
  patch.hunger = Math.min(100, s.hunger + dtHours * 1.6 * k * surv)
  patch.thirst = Math.min(100, s.thirst + dtHours * 2.2 * k * surv)
  // экономика медленно возвращается к норме
  const eco = { ...s.economy }
  for (const r of Object.keys(eco)) eco[r] += (r === 'energy' ? (s.flags.power > 0.6 ? -0.02 : 0.0) : -eco[r] * 0.01) * dtHours
  patch.economy = eco
  useGame.setState(patch)
  worldEvents(Math.floor(t0 / 6), Math.floor(t1 / 6))
  const rel = G().flags.power_relapse
  if (rel && t1 > rel) {
    setFlag('power_relapse', 0)
    setFlag('power', 0.3)
    setFlag('power_fixed', false)
    const q = G().quests.main_power
    if (q && q.outcome === 'partial') {
      useGame.setState({
        quests: {
          ...G().quests,
          main_power: {
            ...q,
            status: 'active',
            stage: G().flags.knows_archive ? 'found' : 'search',
            outcome: undefined,
            log: [...q.log, 'Свет снова погас: временный ремонт не выдержал. Причину нужно устранить.'],
          },
        },
      })
    }
    G().note('«Приёмная-9» снова погружается во тьму — ремонт не выдержал.', 'bad')
  }
}

export const NEWS = [
  'Радио: «Бесплатный совет: если вам кажется, что за вами следят — это вряд ли машины. Машины не следят, они ведут учёт».',
  'Радио: «Караван Дэша прибыл в Приёмную-9. Соль подорожала, слухи — подешевели».',
  'Радио: «Хартия напоминает: дыры в заборе — это технологические проёмы. Не называйте их дырами».',
  'Радио: «Брат Нуль приглашает на вечерний расчёт. Явка не обязательна, но учитывается».',
  'Радио: «Температура за бортом: ну да, ну да».',
]

export function worldEvents(b0: number, b1: number) {
  for (let b = b0 + 1; b <= b1; b++) {
    const r = (Math.sin(b * 12.9898) * 43758.5453) % 1
    const x = Math.abs(r)
    const s = G()
    if (x < 0.25) G().note(NEWS[Math.floor(x * 20) % NEWS.length], 'info')
    else if (x < 0.4) {
      applyEffect({ t: 'econ', res: 'food', n: 0.15 })
      s.note('Караванные пути перерезаны — еда дорожает.', 'warn')
    } else if (x < 0.5) {
      applyEffect({ t: 'econ', res: 'metal', n: -0.1 })
      s.note('Торговцы получили партию металла — цены падают.')
    } else if (x < 0.58 && s.flags.power_lie) {
      applyEffect({ t: 'econ', res: 'electronics', n: 0.1 })
    }
    // перетасовка запасов
    if (x > 0.85) {
      useGame.setState({ flags: { ...G().flags, 'shop:oskar': undefined, 'shop:mama': undefined } })
    }
  }
}
