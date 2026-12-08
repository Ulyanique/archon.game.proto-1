import { G, useGame } from '../../store'
import { applyEffect } from '../effects'
import { NEWS } from './news'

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
