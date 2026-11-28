import type { Actor } from '../../actor'
import type { EnemyContext } from './context'

export function enemyInvestigate(this: Actor, dt: number, context: EnemyContext) {
  const { def, fly, speed, toLast } = context

  if (!toLast) {
    this.state = 'idle'
    return
  }
  const arrived = this.walkTo(toLast.x, toLast.z, speed * 0.8, dt, 2, fly)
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
