import { G } from '../../../game/store'
import { X } from '../../ctx'
import type { Actor } from '../actor'
export function ActorHostileNow(this: Actor): boolean {
  if (this.kind === 'companion') return false
  if (this.kind === 'npc') return this.hostile
  const d = this.def!
  const f = G().flags
  if (d.faction === 'machines') return !f.machines_peace
  if (d.faction === 'raiders') {
    if (d.kind === 'beast') return true
    return this.alertSpec || X.raidAlarm > X.now || (G().rep.raiders ?? 0) <= -15 || !!f.nails_hostile
  }
  return true
}
