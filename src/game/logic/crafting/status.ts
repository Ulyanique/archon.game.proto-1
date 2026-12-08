import { ITEMS, type Recipe } from '../../data'
import { PERKS, SKILLS } from '../../rules'
import { count, hasItem } from '../inventory'
import { hasPerk } from '../progression'
import { skillNow } from '../skills'

export function recipeStatus(r: Recipe): string | null {
  if (r.req && !hasItem(r.req)) return 'Нужны чертежи'
  if (r.perk && !hasPerk(r.perk)) return 'Нужен перк: ' + PERKS.find((p) => p.id === r.perk)?.name
  if (r.skill && skillNow(r.skill[0]) < r.skill[1]) return `${SKILLS.find((k) => k.id === r.skill![0])!.name} ${r.skill[1]}`
  for (const [id, n] of Object.entries(r.needs)) if (count(id) < n) return 'Не хватает: ' + ITEMS[id].name
  return null
}
