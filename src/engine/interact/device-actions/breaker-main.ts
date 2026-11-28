import { applyEffects, flag } from '../../../game/logic'
import { G } from '../../../game/store'
import { audio } from '../../audio'

export function breakerMainAction(need2: (msg: string) => boolean) {
  const st = G
  return {
    prompt: () => (flag('archive_resolved') || flag('archive_dead') ? null : 'Главный рубильник Объекта К'),
    act: () => {
      if (!need2('Это обесточит весь комплекс — культуры мозга погаснут. Нажмите ещё раз, чтобы подтвердить.')) return
      applyEffects([
        { t: 'flag', k: 'archive_dead' },
        { t: 'flag', k: 'archive_breaker_off' },
        { t: 'flag', k: 'archive_resolved' },
        { t: 'power', v: 1 },
        { t: 'rep', f: 'settlers', n: 15 },
        { t: 'rep', f: 'cult', n: -25 },
        { t: 'rep', f: 'machines', n: -40 },
        { t: 'done', id: 'main_power', outcome: 'cut' },
        { t: 'xp', n: 350 },
      ])
      audio.sfx('door')
      st().note('Объект К обесточен. Тишина — абсолютная.', 'bad')
    },
  }
}
