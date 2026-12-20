import { ITEMS } from '../../data'
import { G, useGame } from '../../store'
import { bus } from '../bus'
import { count, hasItem, removeItem } from '../inventory'

export function dropItem(id: string, n = 1) {
  const have = count(id)
  if (have < 1) return
  n = Math.min(n, have)
  if (ITEMS[id].quest) {
    G().note('Квестовый предмет нельзя выбросить', 'warn')
    return
  }
  removeItem(id, n)
  const s = G()
  if (s.equipped.weapon === id && !hasItem(id)) useGame.setState({ equipped: { ...s.equipped, weapon: 'fists' } })
  if (s.equipped.armor === id && !hasItem(id)) useGame.setState({ equipped: { ...s.equipped, armor: null } })
  bus.emit('drop', id, n)
}
