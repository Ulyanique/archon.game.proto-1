import { derived } from '../../game/rules'
import { G, useGame } from '../../game/store'
import { audio } from '../audio'
import { damagePlayer } from '../combat'
import { X, makeNoise } from '../ctx'
import { RAPIER } from '../physics'
import { footstepSurface } from '../surfaces'
import { CROUCH_H, STAND_H } from './body'
import { updateHeld } from './grabbing'
import { Input, down } from './input'
import { currentWeapon } from './weapons'

export const Carry = { ratio: 0 }

// ───── перемещение (фиксированный шаг) ─────
export function canStand(): boolean {
  const P = X.player
  const hit = X.phys.world.intersectionWithShape(
    { x: P.pos.x, y: P.pos.y + 0.3, z: P.pos.z },
    { x: 0, y: 0, z: 0, w: 1 },
    new RAPIER.Capsule(STAND_H - 0.05, 0.33),
    undefined,
    undefined,
    undefined,
    P.body,
  )
  return !hit
}

export const uiBlocked = () => {
  const s = G()
  return !!(s.menu || s.dialogue || s.terminal || s.shop || s.jobsOpen || s.paused || s.gameOver || !s.locked)
}

export function stepPlayer(dt: number) {
  const P = X.player
  const s = G()
  const d = derived(s.character)
  P.prev.copy(P.pos)
  P.invuln = Math.max(0, P.invuln - dt)
  P.fireCd -= dt
  P.reload = Math.max(0, P.reload - dt)
  const blocked = uiBlocked() || P.dead
  const pad = Input.pad
  let fw = blocked ? 0 : (down('forward') ? 1 : 0) - (down('back') ? 1 : 0) + -pad.mz
  let st = blocked ? 0 : (down('right') ? 1 : 0) - (down('left') ? 1 : 0) + pad.mx
  const len = Math.hypot(fw, st)
  if (len > 1) {
    fw /= len
    st /= len
  }
  const wantCrouch = !blocked && (down('crouch') || pad.crouch)
  if (wantCrouch && !P.crouch) {
    P.crouch = true
    P.col.setHalfHeight(CROUCH_H)
    P.pos.y -= 0.3
    P.prev.y -= 0.3
  } else if (!wantCrouch && P.crouch && canStand()) {
    P.crouch = false
    P.col.setHalfHeight(STAND_H)
    P.pos.y += 0.3
    P.prev.y += 0.3
  }
  P.aiming = !blocked && (Input.mouse.has(2) || pad.aim) && !P.held
  const wantSprint = !blocked && down('sprint') && fw > 0 && !P.crouch && !P.aiming && s.stamina > 3 && !P.held
  P.sprint = wantSprint
  P.breath = !blocked && P.aiming && down('sprint')
  let speed = P.crouch ? 2.0 : P.sprint ? 6.6 : 3.9
  if (P.aiming) speed *= 0.65
  if (P.held) speed *= 0.7
  speed *= d.speed * P.speedMul
  const weightRatio = Carry.ratio
  if (weightRatio > 1) speed *= Math.max(0.4, 1.6 - weightRatio * 0.6)
  const sy = Math.sin(P.yaw),
    cy = Math.cos(P.yaw)
  const wx = -sy * fw + cy * st,
    wz = -cy * fw - sy * st
  const accel = P.grounded ? 42 : 7
  const dvx = wx * speed - P.vel.x,
    dvz = wz * speed - P.vel.z
  const dl = Math.hypot(dvx, dvz)
  if (dl > 0.001) {
    const a = Math.min(dl, accel * dt)
    P.vel.x += (dvx / dl) * a
    P.vel.z += (dvz / dl) * a
  }
  if (P.grounded && P.vel.y <= 0) {
    if (P.fallV < -11) {
      damagePlayer((-P.fallV - 11) * 5.5)
      audio.sfx('hurt')
    }
    P.fallV = 0
  }
  if (P.grounded && !blocked && (down('jump') || pad.jump) && s.stamina > 8) {
    P.vel.y = 5.3
    s.stamina > 0 && useGame.setState({ stamina: s.stamina - 8 })
    P.grounded = false
  }
  if (!P.grounded) {
    P.vel.y -= 9.81 * dt
    P.fallV = Math.min(P.fallV, P.vel.y)
  } else if (P.vel.y < 0) P.vel.y = -1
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
  // шаги
  if (P.moving) {
    P.stepDist += hs * dt
    const stride = P.sprint ? 2.6 : 2.0
    if (P.stepDist > stride) {
      P.stepDist -= stride
      audio.footstep(
        footstepSurface(X.phys, P.pos, P.body, P.crouch ? CROUCH_H : STAND_H),
        P.crouch ? 'crouch' : P.sprint ? 'sprint' : 'walk',
      )
      makeNoise(P.pos, P.crouch ? 3 : P.sprint ? 24 : 11)
    }
  }
  P.body.setNextKinematicTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z })
  updateHeld()
}

// ───── ввод, не зависящий от шага ─────
export function lookUpdate(dt: number) {
  const s = G()
  const P = X.player
  if (uiBlocked() || P.dead) {
    Input.dx = Input.dy = 0
    return
  }
  const w = currentWeapon()
  const aimMul = P.aiming ? s.settings.sensAim / Math.max(1, w.zoom * 0.6) : 1
  const base = 0.0022 * s.settings.sens * aimMul
  let dx = Input.dx,
    dy = Input.dy
  if (s.settings.accel) {
    const sp = Math.hypot(dx, dy)
    const f = 1 + Math.min(1.5, sp * 0.02)
    dx *= f
    dy *= f
  }
  P.yaw -= dx * base
  P.pitch -= dy * base * (s.settings.invertY ? -1 : 1)
  P.yaw -= Input.pad.lx * 2.6 * dt * s.settings.sens * aimMul
  P.pitch -= Input.pad.ly * 2.0 * dt * s.settings.sens * aimMul * (s.settings.invertY ? -1 : 1)
  Input.dx = Input.dy = 0
  P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch))
}
