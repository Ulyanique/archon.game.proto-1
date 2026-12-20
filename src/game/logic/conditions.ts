import { G } from '../store'
import { type Cond } from '../story'
import { hasItem } from './inventory'
import { hasPerk } from './progression'
import { skillNow } from './skills'

// ───── условия и эффекты ─────
export function evalCond(c?: Cond): boolean {
  if (!c) return true
  const s = G()
  if (c.flag && !s.flags[c.flag]) return false
  if (c.not && s.flags[c.not]) return false
  if (c.skill && skillNow(c.skill[0]) < c.skill[1]) return false
  if (c.sp && s.character.special[c.sp[0]] < c.sp[1]) return false
  if (c.item && !hasItem(c.item)) return false
  if (c.noItem && hasItem(c.noItem)) return false
  if (c.perk && !hasPerk(c.perk)) return false
  if (c.rep && (s.rep[c.rep[0]] ?? 0) < c.rep[1]) return false
  if (c.bg && s.character.background !== c.bg) return false
  if (c.q) {
    const q = s.quests[c.q[0]]
    if (!q || (q.stage !== c.q[1] && q.status !== c.q[1])) return false
  }
  if (c.money && s.money < c.money) return false
  if (c.companion && !s.companion.active) return false
  if (c.noCompanion && s.companion.active) return false
  return true
}
