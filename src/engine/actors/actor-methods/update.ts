import type { Actor } from '../actor'
export function ActorUpdate(this: Actor, dt: number): void {
  if (this.dead) return
  this.prev.copy(this.pos)
  this.prevYaw = this.yaw
  this.stateT += dt
  this.fireCd -= dt
  this.aimAnim = Math.max(0, this.aimAnim - dt)
  this.reloadT = Math.max(0, this.reloadT - dt)
  this.stun = Math.max(0, this.stun - dt)
  this.slow = Math.max(0, this.slow - dt)
  this.armDebuff = Math.max(0, this.armDebuff - dt)
  if (this.kind === 'companion') return this.updateCompanion(dt)
  if (this.kind === 'npc' && !this.hostile) return this.updateNpc(dt)
  this.updateEnemy(dt)
}
