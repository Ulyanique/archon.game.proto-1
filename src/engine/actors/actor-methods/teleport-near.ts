import { X } from '../../ctx'
import type { Actor } from '../actor'
export function ActorTeleportNear(this: Actor): void {
  const P = X.player
  const a = P.yaw + Math.PI + (Math.random() - 0.5)
  this.pos.set(P.pos.x + Math.sin(a) * 3, P.pos.y + 0.3, P.pos.z + Math.cos(a) * 3)
  this.prev.copy(this.pos)
  this.vy = 0
  this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.cOff, z: this.pos.z })
  this.body.setTranslation({ x: this.pos.x, y: this.pos.y + this.cOff, z: this.pos.z }, true)
}
