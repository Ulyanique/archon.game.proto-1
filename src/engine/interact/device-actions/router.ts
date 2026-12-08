import { applyEffects, flag } from '../../../game/logic'
import { G } from '../../../game/store'
import { check } from '../checks'

export function routerAction(need2: (msg: string) => boolean) {
  const st = G
  return {
    prompt: () => (flag('archive_resolved') ? null : 'Консоль маршрутизации питания'),
    act: () => {
      if (!need2('Вы перенаправите весь поток себе: поселение останется во тьме. Нажмите ещё раз, чтобы подтвердить.')) return
      const r = check('electronics', 45)
      if (r === 'fail') {
        st().note('Консоль отвергает команду.', 'bad')
        return
      }
      applyEffects([
        { t: 'flag', k: 'power_private' },
        { t: 'flag', k: 'archive_resolved' },
        { t: 'power', v: 0.15 },
        { t: 'rep', f: 'settlers', n: -15 },
        { t: 'rep', f: 'machines', n: 5 },
        { t: 'done', id: 'main_power', outcome: 'private' },
        { t: 'xp', n: 350 },
      ])
      st().note('Маршрут принят. Тайник маршрутизации разблокирован.', 'good')
    },
  }
}
