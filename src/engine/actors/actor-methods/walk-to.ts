import { X } from '../../ctx'
import { isOnStairFlight, navLevelAt, navLineClear } from '../../navgrid'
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
  ty?: number,
): boolean {
  let dx = tx - this.pos.x,
    dz = tz - this.pos.z
  const d = Math.hypot(dx, dz)
  const fromLevel = fly ? 0 : navLevelAt(this.pos.x, this.pos.z, this.pos.y)
  const toLevel = fly ? 0 : navLevelAt(tx, tz, ty)
  const onStair = !fly && isOnStairFlight(this.pos.x, this.pos.y, this.pos.z)
  const goalOnStair = !fly && ty !== undefined && isOnStairFlight(tx, ty, tz)
  const levelDiff = !fly && (fromLevel !== toLevel || onStair || goalOnStair)
  if (d < stopDist && !levelDiff) {
    this.path = []
    this.pathIdx = 0
    this.move(0, 0, 0, dt, fly)
    return true
  }
  if (!fly) {
    // путь нужен, только если до цели далеко и прямой линии нет (или нужно сменить этаж).
    // проверку кешируем: navLineClear дорогой, а вызывается каждый кадр
    this.runtime.reachT -= dt
    if (levelDiff) {
      this.runtime.reachClear = false
    } else if (
      this.runtime.reachT <= 0 ||
      this.runtime.reachGoal[0] !== tx ||
      this.runtime.reachGoal[1] !== tz ||
      this.runtime.reachLevel !== fromLevel
    ) {
      this.runtime.reachT = 0.25
      this.runtime.reachGoal = [tx, tz]
      this.runtime.reachLevel = fromLevel
      this.runtime.reachClear = navLineClear(this.pos.x, this.pos.z, tx, tz, fromLevel)
    }
    const hasPortalAhead = this.pathIdx < this.path.length && this.path.slice(this.pathIdx).some((w) => w[3] !== undefined)
    const needPath =
      levelDiff ||
      hasPortalAhead ||
      (!this.runtime.reachClear && (fromLevel > 0 ? d > Math.max(0.35, stopDist) : d > 2.2))
    this.runtime.replanCd = Math.max(0, this.runtime.replanCd - dt)
    if (needPath) {
      const exhausted = this.path.length > 0 && this.pathIdx >= this.path.length && levelDiff
      if (exhausted && this.runtime.replanCd <= 0) {
        this.runtime.replanCd = 0.5
        this.planPath(tx, tz, true, ty)
      } else {
        this.planPath(tx, tz, false, ty)
      }
      while (this.pathIdx < this.path.length) {
        const wp = this.path[this.pathIdx]
        const tol = wp[3] ?? 1.1
        const yOk = wp[2] === undefined || Math.abs(wp[2] - this.pos.y) < 1.15
        if (yOk && Math.hypot(wp[0] - this.pos.x, wp[1] - this.pos.z) < tol) this.pathIdx++
        else break
      }
      if (this.pathIdx < this.path.length) {
        const wp = this.path[this.pathIdx]
        const rawX = wp[0] - this.pos.x,
          rawZ = wp[1] - this.pos.z
        const wd = Math.hypot(rawX, rawZ) || 1
        dx = rawX / wd
        dz = rawZ / wd
        if (levelDiff || hasPortalAhead) {
          for (const other of X.actors) {
            if (other === this || other.dead || Math.abs(other.pos.y - this.pos.y) > 1.8) continue
            const ox = other.pos.x - this.pos.x,
              oz = other.pos.z - this.pos.z,
              od = Math.hypot(ox, oz)
            if (od > 0.01 && od < 1.35 && ox * dx + oz * dz > 0) {
              dx -= (rawZ / wd) * 0.55
              dz += (rawX / wd) * 0.55
              const nd = Math.hypot(dx, dz) || 1
              dx /= nd
              dz /= nd
              break
            }
          }
        }
        // смотрим немного вперёд, чтобы сгладить повороты
        this.turnTo(Math.atan2(dx, dz), dt, wp[3] !== undefined ? 11 : 7)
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
