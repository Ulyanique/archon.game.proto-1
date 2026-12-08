import type { Actor } from '../actor'
import { angDiff } from '../shared'
export function ActorTurnTo(this: Actor, yaw: number, dt: number, rate = 8): void {
  const d = angDiff(this.yaw, yaw)
  this.yaw += Math.sign(d) * Math.min(Math.abs(d), rate * dt)
}
