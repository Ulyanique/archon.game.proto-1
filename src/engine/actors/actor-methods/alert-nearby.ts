import { X } from '../../ctx'
import type { Actor } from '../actor'
export function ActorAlertNearby(this: Actor): void {
  for (const a of X.actors) {
    if (a === this || a.dead || a.kind !== 'enemy' || a.def!.faction !== this.def?.faction) continue
    if (a.pos.distanceTo(this.pos) < 45 && a.state !== 'engage') {
      a.state = 'investigate'
      a.lastKnown = X.player.pos.clone()
      a.stateT = 0
    }
  }
}
