import { X } from '../../ctx'
import type { Actor } from '../actor'
export function ActorDispose(this: Actor): void {
  X.scene.remove(this.group)
  if (!this.dead) X.phys.removeBody(this.body)
}
