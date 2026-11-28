import { X } from '../../ctx'
import { navLineClear } from '../../navgrid'
import type { Actor } from '../actor'
import { _a, _b } from '../actor-resources'
export function ActorWalkTo(
  this: Actor,
  tx: number,
  tz: number,
  speed: number,
  dt: number,
  stopDist = 0.5,
  fly = false,
  precise = false,
): boolean {
  let dx = tx - this.pos.x,
    dz = tz - this.pos.z
  const d = Math.hypot(dx, dz)
  if (d < stopDist) {
    this.path = []
    this.pathIdx = 0
    this.move(0, 0, 0, dt, fly)
    return true
  }
  if (!fly) {
    // путь нужен, только если до цели далеко и прямой линии нет.
    // проверку кешируем: navLineClear дорогой, а вызывается каждый кадр
    this.runtime.reachT -= dt
    if (this.runtime.reachT <= 0 || this.runtime.reachGoal[0] !== tx || this.runtime.reachGoal[1] !== tz) {
      this.runtime.reachT = 0.25
      this.runtime.reachGoal = [tx, tz]
      this.runtime.reachClear = navLineClear(this.pos.x, this.pos.z, tx, tz)
    }
    if (d > 2.2 && !this.runtime.reachClear) {
      this.planPath(tx, tz)
      while (
        this.pathIdx < this.path.length &&
        Math.hypot(this.path[this.pathIdx][0] - this.pos.x, this.path[this.pathIdx][1] - this.pos.z) < 1.1
      )
        this.pathIdx++
      if (this.pathIdx < this.path.length) {
        const wp = this.path[this.pathIdx]
        dx = wp[0] - this.pos.x
        dz = wp[1] - this.pos.z
        const wd = Math.hypot(dx, dz) || 1
        dx /= wd
        dz /= wd
        // смотрим немного вперёд, чтобы сгладить повороты
        this.turnTo(Math.atan2(dx, dz), dt, 7)
        this.move(dx, dz, speed, dt, false)
        return false
      }
    } else if (this.path.length) {
      this.path = []
      this.pathIdx = 0
    }
  }
  dx /= d
  dz /= d
  if (!fly && !(precise && d < 2)) {
    this.steerT -= dt
    if (this.steerT <= 0) {
      this.steerT = 0.18
      const ang0 = Math.atan2(dx, dz)
      let chosen = ang0
      for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.4]) {
        const a = ang0 + off
        _a.set(this.pos.x, this.pos.y + 0.55, this.pos.z)
        _b.set(Math.sin(a), 0, Math.cos(a))
        const h = X.phys.raycast(_a, _b, 1.8, this.body, (c) => {
          const o = X.phys.owners.get(c.handle)
          return !o || o.kind === 'static' || o.kind === 'door' || o.kind === 'prop'
        })
        if (!h || h.dist > 1.6) {
          chosen = a
          break
        }
      }
      this.steerCache.set(Math.sin(chosen), 0, Math.cos(chosen))
    }
    dx = this.steerCache.x
    dz = this.steerCache.z
    if (this.steerCache.lengthSq() < 0.01) {
      this.steerCache.set(dx, 0, dz)
    }
  }
  this.turnTo(Math.atan2(dx, dz), dt, 7)
  this.move(dx, dz, speed, dt, fly, precise && d < 2)
  return false
}
