import { X } from '../../ctx'
import type { Actor } from '../actor'
export function ActorAlliesNear(this: Actor): number {
  let n = 0
  for (const a of X.actors) if (a !== this && a.kind === 'enemy' && !a.dead && a.pos.distanceTo(this.pos) < 30) n++
  return n
}
