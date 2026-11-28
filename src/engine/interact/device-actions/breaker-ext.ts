import { advanceQuest, flag, gainXp, setFlag } from '../../../game/logic'
import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'
import { X, makeNoise } from '../../ctx'
import type { Spec } from '../../sites'
import { check } from '../checks'
import { _p } from '../registry'

export function breakerExtAction(s: Spec) {
  const st = G
  return {
    prompt: () => (flag('archive_breaker_off') ? null : 'Внешний щит питания'),
    act: () => {
      if (flag('archive_breaker_off')) return
      const r = check('electronics', 40)
      if (r === 'success') {
        setFlag('archive_breaker_off', true)
        advanceQuest('main_power', 'inside')
        gainXp(220)
        st().note('Внешний контур обесточен: турели и дроны отключены, шлюз открылся (отказоустойчивый режим).', 'good')
      } else if (r === 'partial') {
        st().note('Искра бьёт по руке. Щит не поддаётся (−10 здоровья).', 'warn')
        useGame.setState({ hp: Math.max(1, st().hp - 10) })
      } else {
        setFlag('machines_alert', true)
        st().note('Сработала сигнализация!', 'bad')
        audio.sfx('alarm')
        makeNoise(_p.set(s.x, s.y, s.z), 80)
        for (const a of X.actors)
          if (a.def?.faction === 'machines') {
            a.state = 'investigate'
            a.lastKnown = X.player.pos.clone()
          }
      }
    },
  }
}
