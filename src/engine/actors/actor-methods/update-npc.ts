import { G } from '../../../game/store'
import { type NpcDef } from '../../../game/story'
import { X } from '../../ctx'
import { NpcRoutine, routineFor } from '../../routines'
import type { Actor } from '../actor'
export function ActorUpdateNpc(this: Actor, dt: number): void {
  const P = X.player
  const d = this.pos.distanceTo(P.pos)
  if (this.talking) {
    this.faceTarget(P.pos, dt, 6)
    this.move(0, 0, 0, dt)
    return
  }
  const n = this.npc!
  const h = ((G().time % 24) + 24) % 24
  const def = routineFor(this.npcId ?? '', this.id, h)
  if (def) {
    if (this.routine?.def !== def) this.routine = new NpcRoutine(def)
    const nearPlayer = d < 2.1
    this.routine.update(dt, this, nearPlayer || this.stun > 0 || X.now - this.lastHurt < 1)
    if (nearPlayer) this.faceTarget(P.pos, dt, 3)
    return
  }
  this.routine = undefined

  let tgt: NpcDef['post'] = n.post
  if (h >= 18 && h < 22 && n.social) tgt = n.social
  else if (h >= 22 || h < 6) tgt = n.home
  if (this.npcId === 'op4' || n.faction === 'raiders') tgt = n.post
  if (this.id.startsWith('hn:')) tgt = n.post
  const arrived = tgt[2] !== undefined ? this.walkTo(tgt[0], tgt[1], 1.9, dt, 1.3, false, false, tgt[2]) : this.walkTo(tgt[0], tgt[1], 1.9, dt, 1.3)
  if (arrived) {
    this.idleT -= dt
    if (d < 7 && !(h >= 22 || h < 6)) this.faceTarget(P.pos, dt, 2.5)
    else if (this.idleT < 0) {
      this.idleT = 3 + Math.random() * 5
      this.yaw += (Math.random() - 0.5) * 1.4
    }
  }
  if (this.npcId === 'bollard' && G().flags.crowe_dead) this.hostile = true
}
