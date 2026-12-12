import { X } from '../../ctx'
import { queryActorsNear } from '../spatial-index'
import type { Actor } from '../actor'

const nearby: Actor[] = []

export function ActorAlertNearby(this: Actor): void {
  for (const actor of queryActorsNear(X.actors, this.pos.x, this.pos.z, 45, nearby)) {
    if (actor === this || actor.dead || actor.kind !== 'enemy' || actor.def!.faction !== this.def?.faction) continue
    if (actor.pos.distanceTo(this.pos) < 45 && actor.state !== 'engage') {
      actor.state = 'investigate'
      actor.lastKnown = X.player.pos.clone()
      actor.stateT = 0
    }
  }
}
