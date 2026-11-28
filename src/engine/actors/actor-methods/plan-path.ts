import { findNavPath } from '../../navgrid'
import type { Actor } from '../actor'
export function ActorPlanPath(this: Actor, tx: number, tz: number, force = false): void {
  this.pathT -= 1
  const stale = Math.hypot(this.pathGoal[0] - tx, this.pathGoal[1] - tz) > 2.5
  const need = force || !this.path.length || stale
  if (!need) return
  this.pathGoal = [tx, tz]
  this.path = findNavPath(this.pos.x, this.pos.z, tx, tz) ?? []
  this.pathIdx = 0
}
