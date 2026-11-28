import { RECIPES } from '../../data'
import { bus } from '../bus'
import { addItem, removeItem } from '../inventory'
import { gainXp, hasPerk } from '../progression'
import { recipeStatus } from './status'

export function craft(id: string) {
  const r = RECIPES.find((x) => x.id === id)!
  if (recipeStatus(r)) return
  const half = hasPerk('engineer') && r.gives[0].startsWith('a_') ? 0.5 : 1
  for (const [i, n] of Object.entries(r.needs)) removeItem(i, Math.max(1, Math.ceil(n * half)))
  addItem(r.gives[0], r.gives[1])
  gainXp(10, true)
  bus.emit('sfx', 'craft')
}
