import { ITEMS, RECIPES, SCRAP_YIELD, type Recipe } from '../data'
import { PERKS, SKILLS } from '../rules'
import { G, useGame } from '../store'
import { bus } from './bus'
import { addItem, count, hasItem, removeItem } from './inventory'
import { gainXp, hasPerk } from './progression'
import { skillNow } from './skills'

// ───── крафт ─────
export function recipeStatus(r: Recipe): string | null {
  if (r.req && !hasItem(r.req)) return 'Нужны чертежи'
  if (r.perk && !hasPerk(r.perk)) return 'Нужен перк: ' + PERKS.find((p) => p.id === r.perk)?.name
  if (r.skill && skillNow(r.skill[0]) < r.skill[1]) return `${SKILLS.find((k) => k.id === r.skill![0])!.name} ${r.skill[1]}`
  for (const [id, n] of Object.entries(r.needs)) if (count(id) < n) return 'Не хватает: ' + ITEMS[id].name
  return null
}

export function craft(id: string) {
  const r = RECIPES.find((x) => x.id === id)!
  if (recipeStatus(r)) return
  const half = hasPerk('engineer') && r.gives[0].startsWith('a_') ? 0.5 : 1
  for (const [i, n] of Object.entries(r.needs)) removeItem(i, Math.max(1, Math.ceil(n * half)))
  addItem(r.gives[0], r.gives[1])
  gainXp(10, true)
  bus.emit('sfx', 'craft')
}

export function scrapItem(id: string) {
  const y = SCRAP_YIELD[id]
  if (!y || count(id) < 1) return
  removeItem(id, 1)
  const s = G()
  if (s.equipped.weapon === id && !hasItem(id)) useGame.setState({ equipped: { ...s.equipped, weapon: 'fists' } })
  for (const [i, n] of y) addItem(i, n)
}
