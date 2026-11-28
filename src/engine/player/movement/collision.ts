import { X } from '../../ctx'

export function movePlayer(P: typeof X.player, dt: number) {
  const k = X.ctrl
  k.computeColliderMovement(P.col, { x: P.vel.x * dt, y: P.vel.y * dt, z: P.vel.z * dt })
  const m = k.computedMovement()
  P.grounded = k.computedGrounded()
  if (P.grounded && P.vel.y < 0) P.vel.y = 0
  if (m.y < P.vel.y * dt - 0.001 && P.vel.y > 0) P.vel.y = 0
  P.pos.x += m.x
  P.pos.y += m.y
  P.pos.z += m.z
  const hs = Math.hypot(m.x, m.z) / dt
  if (hs < Math.hypot(P.vel.x, P.vel.z) * 0.5) {
    P.vel.x *= 0.8
    P.vel.z *= 0.8
  }
  P.moving = hs > 0.5 && P.grounded
  P.legT += hs * dt * 2.2
  return hs
}
