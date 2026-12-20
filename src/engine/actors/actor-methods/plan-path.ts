import { findNavPath, findNavWaypoints, isOnStairFlight, navLevelAt } from '../../navgrid'
import type { Actor } from '../actor'
export function ActorPlanPath(this: Actor, tx: number, tz: number, force = false, ty?: number): void {
  this.pathT -= 1
  const toLvl = navLevelAt(tx, tz, ty)
  const prevLvl = navLevelAt(this.pathGoal[0], this.pathGoal[1], this.runtime.pathGoalY)
  const stale = Math.hypot(this.pathGoal[0] - tx, this.pathGoal[1] - tz) > 2.5 || toLvl !== prevLvl
  const need = force || !this.path.length || stale
  if (!need) return
  this.pathGoal = [tx, tz]
  this.runtime.pathGoalY = ty
  const fromLvl = navLevelAt(this.pos.x, this.pos.z, this.pos.y)
  if (
    fromLvl > 0 ||
    toLvl > 0 ||
    isOnStairFlight(this.pos.x, this.pos.y, this.pos.z) ||
    (ty !== undefined && isOnStairFlight(tx, ty, tz))
  ) {
    this.path = findNavWaypoints(this.pos.x, this.pos.y, this.pos.z, tx, ty ?? 0, tz) ?? []
  } else {
    this.path = findNavPath(this.pos.x, this.pos.z, tx, tz) ?? []
  }
  this.pathIdx = 0
}
