import { derived } from '../../../game/rules'
import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'

export function medstationAction() {
  const st = G
  return {
    prompt: () => 'Медицинская станция',
    act: () => {
      const free = (st().rep.settlers ?? 0) >= 30
      const cost = free ? 0 : 20
      if (st().money < cost) {
        st().note('Нужно 20 кр.', 'bad')
        return
      }
      useGame.setState({
        money: st().money - cost,
        hp: derived(st().character).hpMax,
        bleeding: false,
        infection: false,
        rad: Math.max(0, st().rad - 30),
      })
      st().note(cost ? 'Станция: лечение за 20 кр.' : 'Станция: бесплатно — для своих', 'good')
      audio.sfx('use')
    },
  }
}
