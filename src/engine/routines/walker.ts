import { HUB_ROUTINES } from './schedule'
import { type RoutineAction, type RoutineDef, type RoutineWalker } from './types'

export class NpcRoutine {
  index = 0
  elapsed = 0
  carrying = false
  phase: 'travel' | 'activity' | 'yield' | 'blocked' = 'travel'
  private stalled = 0
  private retry = 0
  private lastX = NaN
  private lastZ = NaN
  constructor(public readonly def: RoutineDef) {}
  get stop() {
    return this.def.stops[this.index]
  }
  get action(): RoutineAction | null {
    return this.phase === 'activity' ? this.stop.action : null
  }
  /** Пауза не съедает длительность занятия. После преграды не пересчитываем A* каждый кадр. */
  update(dt: number, a: RoutineWalker, paused = false) {
    if (paused) {
      this.phase = 'yield'
      this.stalled = 0
      this.lastX = a.pos.x
      this.lastZ = a.pos.z
      a.move(0, 0, 0, dt)
      return
    }
    if (this.retry > 0) {
      this.retry = Math.max(0, this.retry - dt)
      this.phase = 'blocked'
      a.move(0, 0, 0, dt)
      return
    }
    const s = this.stop
    const distance = Math.hypot(s.x - a.pos.x, s.z - a.pos.z)
    const dy = s.y !== undefined && a.pos.y !== undefined ? Math.abs(s.y - a.pos.y) : 0
    if (distance > 0.25 || dy > 1.1) {
      this.phase = 'travel'
      this.elapsed = 0
      const moved = Math.hypot(a.pos.x - this.lastX, a.pos.z - this.lastZ)
      this.stalled = Number.isFinite(moved) && moved < dt * 0.08 ? this.stalled + dt : 0
      this.lastX = a.pos.x
      this.lastZ = a.pos.z
      if (this.stalled > 8) {
        this.retry = 5
        this.stalled = 0
        a.move(0, 0, 0, dt)
        return
      }
      if (s.y !== undefined) a.walkTo(s.x, s.z, this.def.speed, dt, 0.22, false, true, s.y)
      else a.walkTo(s.x, s.z, this.def.speed, dt, 0.22, false, true)
      return
    }
    this.stalled = 0
    this.lastX = a.pos.x
    this.lastZ = a.pos.z
    this.phase = 'activity'
    a.move(0, 0, 0, dt)
    a.turnTo(s.yaw, dt, 2)
    this.elapsed += dt
    if (this.elapsed >= s.seconds) {
      if (s.cargo !== undefined) this.carrying = s.cargo
      this.index = (this.index + 1) % this.def.stops.length
      this.elapsed = 0
      this.phase = 'travel'
    }
  }
}

export function routineFor(npcId: string, id: string, hour: number) {
  const h = ((hour % 24) + 24) % 24
  return id === 'npc:' + npcId && h >= 6 && h < 18 ? HUB_ROUTINES[npcId] : undefined
}
