import { X } from '../../ctx'
import { queryActorsNear } from '../spatial-index'
import type { Actor } from '../actor'

const nearby: Actor[] = []

export function ActorAlliesNear(this: Actor): number {
  let count = 0
  for (const actor of queryActorsNear(X.actors, this.pos.x, this.pos.z, 30, nearby)) {
    if (actor !== this && actor.kind === 'enemy' && !actor.dead && actor.pos.distanceTo(this.pos) < 30) count++
  }
  return count
}
