import { down } from '../player/input'
import type { X } from '../ctx'
import type { movementIntent } from '../player/movement/intent'
import type { waterAt } from './column'

import { MAX_AIR } from './config'
export { MAX_AIR } from './config'
export function isSwimming(p: typeof X.player, w: ReturnType<typeof waterAt>) {
  return !!w && w.depth > 1 && p.pos.y < w.level + 0.25
}
/** Kinematic swimmer: velocity -> the same Rapier capsule sweep as walking, no position snapping. */
export function swimVelocity(
  p: typeof X.player,
  w: NonNullable<ReturnType<typeof waterAt>>,
  dt: number,
  intent: ReturnType<typeof movementIntent>,
) {
  const { fw, st, blocked, pad } = intent,
    sy = Math.sin(p.yaw),
    cy = Math.cos(p.yaw)
  const speed = Math.min(2, intent.speed),
    targetX = (-sy * fw + cy * st) * speed + w.flowX,
    targetZ = (-cy * fw - sy * st) * speed + w.flowZ
  const alpha = Math.min(1, dt * 3)
  p.vel.x += (targetX - p.vel.x) * alpha
  p.vel.z += (targetZ - p.vel.z) * alpha
  const dive = blocked
    ? 0
    : Number(down('jump') || pad.jump) - Number(down('crouch') || pad.crouch) + fw * Math.sin(p.pitch)
  // Slight positive buoyancy at depth, stable surface equilibrium with the head above water.
  const float = Math.max(-2, Math.min(0.8, (w.level - 0.35 - p.pos.y) * 2))
  p.vel.y += (dive * 2 + float - p.vel.y) * alpha
  p.fallV = 0
  p.sprint = false
  p.aiming = false
  p.moving = false
}
/** Returns damage events, leaving game damage/armour policy to the runtime. */
export function breathe(p: typeof X.player, w: ReturnType<typeof waterAt>, dt: number) {
  const submerged = !!w && p.pos.y + (p.crouch ? 0.45 : 0.7) < w.level - 0.06
  p.air = Math.max(0, Math.min(MAX_AIR, p.air + (submerged ? -dt : dt * 4)))
  if (submerged && p.air === 0) {
    p.drownT += dt
    if (p.drownT >= 1) {
      p.drownT -= 1
      return 12
    }
  } else p.drownT = 0
  return 0
}
