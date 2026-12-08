import { addItem, flag, setFlag } from '../../../game/logic'
import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'

export function vendingAction() {
  const st = G
  return {
    prompt: () => ((flag('vend') ?? 0) >= 4 ? 'Автомат (пусто)' : 'Автомат «Вольт» — 10 кр.'),
    act: () => {
      const n = flag('vend') ?? 0
      if (n >= 4) {
        st().note('Автомат: «Ваш запрос принят. Ваш запрос отклонён. Спасибо».')
        return
      }
      if (st().money < 10) {
        st().note('Недостаточно кредитов', 'bad')
        return
      }
      useGame.setState({ money: st().money - 10 })
      setFlag('vend', n + 1)
      addItem('d_volt', 1)
      audio.sfx('coin')
    },
  }
}
