import { X } from '../../ctx'
import type { Actor } from '../actor'
export function ActorPivotSpin(this: Actor, _dt: number): void {
  if (this.model.pivot) this.model.pivot.rotation.z = Math.sin(X.now * 3 + this.pos.x) * 0.05
}
