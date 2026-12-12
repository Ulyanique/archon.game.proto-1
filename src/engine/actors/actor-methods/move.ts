import { X } from '../../ctx'
import { isWalkable, navLevelAt } from '../../navgrid'
import { updateActorSpatialIndex } from '../spatial-index'
import type { Actor } from '../actor'
export function ActorMove(this: Actor, dx: number, dz: number, speed: number, dt: number, fly = false, precise = false): void {
  // мягкий запрет идти в непроходимую точку — только для «свободного» движения:
  // если путь уже проложен A*, доверяем ему и не мешаем (иначе обход зацикливается)
  // Точный подход к рабочей точке проверяет Rapier: грубая клетка не должна
  // отталкивать NPC от прилавка за 1.6 м до безопасного места. Бой сохраняет старый режим.
  const lvl = fly ? 0 : navLevelAt(this.pos.x, this.pos.z, this.pos.y)
  if (!fly && !precise && !this.path.length && (dx || dz) && !isWalkable(this.pos.x + dx * 0.9, this.pos.z + dz * 0.9, lvl)) {
    const side = Math.atan2(dx, dz) + Math.PI / 2
    if (isWalkable(this.pos.x + Math.sin(side) * 0.9, this.pos.z + Math.cos(side) * 0.9, lvl)) {
      dx = Math.sin(side)
      dz = Math.cos(side)
    } else if (isWalkable(this.pos.x - Math.sin(side) * 0.9, this.pos.z - Math.cos(side) * 0.9, lvl)) {
      dx = -Math.sin(side)
      dz = -Math.cos(side)
    }
  }
  const k = X.ctrl
  const sp = speed * (this.slow > 0 ? 0.5 : 1)
  if (fly) {
    const ty = this.hover + this.groundHint()
    this.vy = (ty - this.pos.y) * 2.2
    this.grounded = true
  } else if (this.grounded) this.vy = Math.max(this.vy, -0.5)
  else this.vy -= 9.81 * dt
  k.computeColliderMovement(this.col, { x: dx * sp * dt, y: this.vy * dt, z: dz * sp * dt })
  const m = k.computedMovement()
  if (!fly) this.grounded = k.computedGrounded()
  this.pos.x += m.x
  this.pos.y += m.y
  this.pos.z += m.z
  updateActorSpatialIndex(this)
  this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.cOff, z: this.pos.z })
  this.speedNow = Math.hypot(m.x, m.z) / dt
}
