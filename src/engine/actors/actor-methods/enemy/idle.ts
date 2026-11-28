import { X } from '../../../ctx'
import type { Actor } from '../../actor'
import type { EnemyContext } from './context'

export function enemyIdle(this: Actor, dt: number, context: EnemyContext) {
  const { def, fly, speed } = context

  if (this.patrol && this.patrol.length) {
    this.state = 'patrol'
    const p = this.patrol[this.patrolIdx]
    if (this.walkTo(p[0], p[1], speed * 0.55, dt, 1.5, fly)) this.patrolIdx = (this.patrolIdx + 1) % this.patrol.length
  } else if (this.wander && def.kind !== 'turret') {
    this.wanderT -= dt
    if (this.wanderT < 0) {
      this.wanderT = 5 + Math.random() * 6
      const a = Math.random() * 6.28
      this.lastWander = [this.home.x + Math.sin(a) * 10, this.home.z + Math.cos(a) * 10]
    }
    if (this.lastWander) this.walkTo(this.lastWander[0], this.lastWander[1], speed * 0.4, dt, 1, fly)
  } else if (def.kind === 'turret') {
    this.turnTo(this.yaw + Math.sin(X.now * 0.6) * 0.02, dt, 1)
  } else {
    this.move(0, 0, 0, dt, fly)
    this.idleT -= dt
    if (this.idleT < 0) {
      this.idleT = 3 + Math.random() * 4
      this.yaw += (Math.random() - 0.5) * 1.6
    }
  }
  if (def.kind === 'drone') this.pivotSpin(dt)
  return
}
