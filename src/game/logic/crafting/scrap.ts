import { SCRAP_YIELD } from '../../data'
import { G, useGame } from '../../store'
import { addItem, count, hasItem, removeItem } from '../inventory'

export function scrapItem(id: string) {
  const y = SCRAP_YIELD[id]
  if (!y || count(id) < 1) return
  removeItem(id, 1)
  const s = G()
  if (s.equipped.weapon === id && !hasItem(id)) useGame.setState({ equipped: { ...s.equipped, weapon: 'fists' } })
  for (const [i, n] of y) addItem(i, n)
}
