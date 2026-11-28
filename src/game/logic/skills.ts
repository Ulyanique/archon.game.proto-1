import { ITEMS } from '../data'
import { skillValue, type SkillId } from '../rules'
import { G } from '../store'

/** значение навыка с учётом предметов и компаньона */
export function skillNow(id: SkillId): number {
  const s = G()
  let extra = 0
  for (const [item, n] of Object.entries(s.inventory)) {
    if (n <= 0) continue
    for (const t of ITEMS[item]?.tags ?? []) {
      const m = t.match(/^bonus:(\w+):(\d+)$/)
      if (m && m[1] === id) extra += +m[2]
    }
  }
  if (s.companion.active && (id === 'hacking' || id === 'electronics')) extra += 10
  return skillValue(s.character, id, extra)
}

export function extraSkill(id: SkillId) {
  return skillNow(id) - skillValue(G().character, id)
}
