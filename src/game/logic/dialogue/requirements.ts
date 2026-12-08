import { ITEMS } from '../../data'
import { BACKGROUNDS, FACTIONS, PERKS, SKILLS, SPECIAL_INFO } from '../../rules'
import { type Cond } from '../../story'

/** Прогрессионное условие, которое стоит показать игроку серым вместо скрытия */
export function reqLabel(c: Cond): string | null {
  const parts: string[] = []
  if (c.skill) parts.push(`${SKILLS.find((k) => k.id === c.skill![0])?.name} ${c.skill[1]}`)
  if (c.sp) parts.push(`${SPECIAL_INFO.find((x) => x.key === c.sp![0])?.name ?? c.sp[0]} ${c.sp[1]}`)
  if (c.perk) parts.push(`перк «${PERKS.find((p) => p.id === c.perk)?.name}»`)
  if (c.rep) parts.push(`репутация ${FACTIONS.find((f) => f.id === c.rep![0])?.name ?? c.rep[0]} ${c.rep[1]}`)
  if (c.money) parts.push(`${c.money} кр.`)
  if (c.item) parts.push(ITEMS[c.item]?.name ?? c.item)
  if (c.bg) parts.push(`предыстория «${BACKGROUNDS.find((b) => b.id === c.bg)?.name}»`)
  if (c.companion) parts.push('компаньон')
  return parts.length ? parts.join(', ') : null
}
