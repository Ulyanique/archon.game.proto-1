import type { Actor } from '../../actor'
import type { EnemyContext } from './context'

export function enemyRetreat(this: Actor, dt: number, context: EnemyContext) {
  const { P, weapon, hostile, speed } = context

  if (!hostile) {
    this.state = 'idle'
    return
  }
  const away = this.pos.clone().sub(P.pos).setY(0).normalize()
  this.walkTo(this.pos.x + away.x * 8, this.pos.z + away.z * 8, speed * 1.1, dt, 0.5)
  if (this.hasLos && this.fireCd <= 0 && this.dist < weapon.range) {
    this.fireCd = (60 / weapon.rpm) * 3
    this.shoot(weapon, this.targetPoint(), 'enemy', this.dmgMul)
  }
  if (this.hp > this.maxHp * 0.55 || this.stateT > 12) this.state = 'engage'
  return
}
