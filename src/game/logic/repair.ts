import { G, useGame } from '../store'
import { bus } from './bus'
import { count, removeItem } from './inventory'
import { hasPerk } from './progression'
import { skillNow } from './skills'

export function repairWeapon(id: string) {
  const s = G()
  const cond = s.cond[id] ?? 100
  if (cond >= 99) {
    s.note('Оружие в порядке')
    return
  }
  const need = hasPerk('engineer') ? 1 : 2
  if (count('c_scrap') < need) {
    s.note(`Нужно: Металлолом ×${need}`, 'warn')
    return
  }
  removeItem('c_scrap', need)
  const gain = 25 + skillNow('repair') * 0.4
  useGame.setState({ cond: { ...s.cond, [id]: Math.min(100, cond + gain) } })
  s.note(`Оружие отремонтировано (+${Math.round(gain)}%)`, 'good')
  bus.emit('sfx', 'craft')
}
