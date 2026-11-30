import { waterAt } from '../../water/column'
import * as THREE from 'three'
import { G, useGame } from '../../../game/store'
import { X } from '../../ctx'
import { vehicleEgressClear } from '../egress'
import { releaseHeld } from '../../player/grabbing'
import { BUGGY, BUGGY_LAYOUT as L } from './config'
import type { Buggy } from './instance'

export function enterBuggy(b: Buggy) {
  if (b.occupied || X.player.dead) return
  if (Math.hypot(...(Object.values(b.physics.body.linvel()) as [number, number, number])) > 1.5) {
    G().note('Дождитесь остановки багги', 'warn')
    return
  }
  seatBuggy(b, false)
}
/** An already occupied save is not a new boarding attempt at speed. */
export function restoreBuggySeat(b: Buggy) {
  seatBuggy(b, true)
}
function seatBuggy(b: Buggy, restoring: boolean) {
  if (X.player.held) releaseHeld(false)
  b.physics.body.collider(0).setMass(BUGGY.mass + BUGGY.driverMass)
  b.physics.body.recomputeMassPropertiesFromColliders()
  b.occupied = true
  b.idle = 0
  b.wasSleeping = false
  b.physics.body.wakeUp()
  const p = X.player
  p.swimming = false
  p.col.setEnabled(false)
  p.crouch = false
  p.col.setHalfHeight(0.55)
  p.pos.copy(b.local(L.driverX, L.eyeY - 0.7, L.seatZ))
  p.prev.copy(p.pos)
  p.vel.copy(b.physics.body.linvel())
  p.body.setTranslation(p.pos, false)
  p.body.setNextKinematicTranslation(p.pos)
  p.aiming = p.sprint = p.moving = false
  if (!restoring) {
    p.yaw = b.yaw() + Math.PI
    p.pitch = 0
  }
  const binding = (action: string) => G().settings.bindings[action]?.replace('Key', '') ?? action
  if (!restoring)
    G().note(
      `Багги: ${binding('forward')}/${binding('back')} — газ/реверс, ${binding('jump')} — тормоз, ${binding('vehicleCamera')} — сменить вид, ${binding('use')} — выход после остановки`,
      'good',
    )
}
export function exitBuggy(b: Buggy) {
  if (!b.occupied) return true
  if (b.suspended) {
    G().note('Дождитесь подготовки местности перед выходом', 'warn')
    return false
  }
  const water = waterAt(b.current.x, b.current.z),
    v = b.physics.body.linvel()
  const speed = water && water.level > b.current.y + 0.6 ? Math.hypot(v.x, v.z) : Math.hypot(v.x, v.y, v.z)
  if (speed > 1.5) {
    G().note('Сначала остановите багги', 'warn')
    return false
  }
  const p = X.player,
    seat = b.local(L.driverX, L.eyeY - 0.7, L.seatZ),
    support = X.phys.raycast(
      new THREE.Vector3(seat.x, b.current.y + 2, seat.z),
      new THREE.Vector3(0, -1, 0),
      5,
      b.physics.body,
      (c) => c.handle !== p.col.handle && !c.isSensor(),
    )
  for (const [side, z] of [
    [L.exitX, L.seatZ],
    [-L.exitX, L.seatZ],
    [L.exitX + 0.15, -1.1],
    [-L.exitX - 0.15, -1.1],
  ]) {
    const target = b.local(side, 0, z)
    if (!X.world.physicsCoverageReady(target.x, target.z, 0.4)) continue
    const hit = X.phys.raycast(
      new THREE.Vector3(target.x, b.current.y + 2, target.z),
      new THREE.Vector3(0, -1, 0),
      5,
      b.physics.body,
      (c) => c.handle !== p.col.handle && !c.isSensor(),
    )
    const column = waterAt(target.x, target.z),
      swimmingExit = !!column && column.depth > 1.5 && column.level > b.current.y + 0.6
    if (swimmingExit) target.y = Math.max(column!.bottom + 0.94, b.current.y + 0.1)
    else {
      if (support && (support.normal.y < 0.65 || support.point.y > b.current.y + 0.15)) continue
      if (!hit || hit.normal.y < 0.65 || hit.point.y > b.current.y + 0.15 || hit.point.y < b.current.y - 1.2) continue
      target.y = hit.point.y + 0.94
    }
    // Follow the supported floor height instead of sweeping horizontally at the
    // destination height: that would incorrectly reject every downhill exit.
    // Deep-water escape has no nearby floor; retain its landing-level corridor.
    seat.y = !swimmingExit && support ? support.point.y + 0.94 : target.y
    if (!vehicleEgressClear(b.physics.body, seat, target)) continue
    b.physics.body.collider(0).setMass(BUGGY.mass)
    b.physics.body.recomputeMassPropertiesFromColliders()
    b.occupied = false
    p.col.setEnabled(true)
    p.pos.copy(target)
    p.prev.copy(target)
    p.vel.set(0, 0, 0)
    p.body.setTranslation(target, true)
    p.body.setNextKinematicTranslation(target)
    p.grounded = true
    p.invuln = Math.max(p.invuln, 1)
    useGame.setState({ hudMsg: null })
    return true
  }
  G().note('Нет безопасного места для выхода: отъедьте от препятствия', 'warn')
  return false
}
export function registerBuggy(b: Buggy) {
  X.interactables.push({
    id: BUGGY.id,
    kind: 'vehicle',
    radius: 1,
    pos: () => b.local(L.entryX, 0.35, L.seatZ),
    prompt: () => (b.occupied ? null : 'Сесть в багги'),
    act: () => enterBuggy(b),
  })
}
