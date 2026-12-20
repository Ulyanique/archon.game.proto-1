import { adjustRep, setFlag } from '../../../game/logic'
import { G } from '../../../game/store'
import { X } from '../../ctx'
import type { Actor } from '../actor'
export function ActorProvoke(this: Actor): void {
  if (this.hostile) return
  this.hostile = true
  this.state = 'engage'
  adjustRep(this.npc!.faction === 'cult' ? 'cult' : 'settlers', -10)
  G().note('Преступление! Свидетели видели нападение', 'bad')
  if (this.npcId === 'nails') setFlag('nails_hostile', true)
  for (const a of X.actors)
    if (a !== this && a.kind === 'npc' && a.npc?.faction === 'settlers' && (a.npcId === 'bollard' || a.pos.distanceTo(this.pos) < 25)) {
      if (a.npcId === 'bollard') a.hostile = true
    }
}
