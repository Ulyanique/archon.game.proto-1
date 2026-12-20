import { isOnStairFlight, navLevelAt } from '../../../navgrid'
import type { Actor } from '../../actor'
import type { EnemyContext } from './context'

export function enemyInvestigate(this: Actor, dt: number, context: EnemyContext) {
  const { def, fly, speed, toLast } = context

  if (!toLast) {
    this.state = 'idle'
    return
  }
  const ty = toLast.y - 0.5
  const multi =
    !fly &&
    (navLevelAt(this.pos.x, this.pos.z, this.pos.y) > 0 ||
      navLevelAt(toLast.x, toLast.z, ty) > 0 ||
      isOnStairFlight(this.pos.x, this.pos.y, this.pos.z))
  const arrived = multi ? this.walkTo(toLast.x, toLast.z, speed * 0.8, dt, 2, fly, false, ty) : this.walkTo(toLast.x, toLast.z, speed * 0.8, dt, 2, fly)
  // если игрок рядом, но за стеной — продолжаем искать, не сбрасываем тревогу
  const searching = this.hostileNow() && this.dist < 42 && (this.alertSpec || this.alerted)
  if (arrived && this.stateT > 2 && !searching) {
    if (this.stateT > 6) {
      this.state = this.patrol ? 'patrol' : 'idle'
      this.alerted = false
    }
  }
  if (def.kind === 'turret') this.faceTarget(toLast, dt, 3)
  return
}
