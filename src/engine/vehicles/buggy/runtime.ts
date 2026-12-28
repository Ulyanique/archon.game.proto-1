import { validBuggySave } from './save'
import { placeBuggyCamera } from './camera'
import { waterAt } from '../../water/column'
import * as THREE from 'three'
import { G } from '../../../game/store'
import { X } from '../../ctx'
import { Input, down } from '../../player/input'
import { uiBlocked } from '../../player/movement/gates'
import { BUGGY, BUGGY_LAYOUT as L } from './config'
import { Buggy } from './instance'
import { restoreBuggySeat, exitBuggy, registerBuggy } from './access'

let buggy: Buggy | null = null
export const currentBuggy = () => buggy
export const isDriving = () => !!buggy?.occupied
export function clearBuggy() {
  X.world?.cancelPhysicsPreparation(BUGGY.id)
  if (!buggy) return
  X.player.col.setEnabled(true)
  X.interactables = X.interactables.filter((i) => i.id !== BUGGY.id)
  buggy.dispose()
  buggy = null
}
export function prepareBuggyPhysicsPath(b: Buggy) {
  if (b.dormant || !X.world?.preparePhysicsPath) return
  const v = b.physics.body.linvel()
  X.world.preparePhysicsPath(
    BUGGY.id,
    b.current.x,
    b.current.z,
    b.current.x + v.x * 1.5,
    b.current.z + v.z * 1.5,
    1,
    -0.5,
  )
}
export function resetBuggy(save?: unknown) {
  clearBuggy()
  const restored = validBuggySave(save) ? save : undefined
  if (restored?.occupied) X.world.warm(restored.pos[0], restored.pos[2], 1)
  buggy = new Buggy(restored)
  registerBuggy(buggy)
  if (restored?.occupied) restoreBuggySeat(buggy)
  if (buggy.occupied || !buggy.physics.body.isSleeping()) prepareBuggyPhysicsPath(buggy)
}
export const saveBuggy = () => buggy?.save()
export const useBuggy = () => (buggy?.occupied ? (exitBuggy(buggy), true) : false)
export function stepBuggy(dt: number) {
  const b = buggy
  if (!b) return
  const body = b.physics.body
  if (b.occupied && X.player.dead) {
    b.occupied = false
    b.physics.setDriverPresent(false)
    X.player.col.setEnabled(true)
  }
  const distance = b.current.distanceTo(X.player.pos)
  if (!b.occupied && distance > 110) {
    X.world.cancelPhysicsPreparation(BUGGY.id)
    b.coverage.reset()
    if (!b.dormant) body.setEnabled(false)
    b.dormant = true
    b.suspended = false
    return
  }
  b.dormant = false
  const v = body.linvel()
  prepareBuggyPhysicsPath(b)
  const ready = b.coverage.ready(X.world, b.current.x, b.current.z, 2, v.x * dt, v.z * dt)
  if (b.suspended !== !ready || body.isEnabled() !== ready) {
    b.suspended = !ready
    body.setEnabled(ready)
  }
  if (!ready) {
    b.prev.copy(b.current)
    b.prevQ.copy(b.currentQ)
    return
  }
  if (b.wasSleeping && !body.isSleeping()) b.idle = 0
  body.resetForces(false)
  b.prev.copy(b.current)
  b.prevQ.copy(b.currentQ)
  const water = waterAt(b.current.x, b.current.z)
  const flooded = !!water && water.level > b.current.y + 0.3
  const enabled = b.occupied && !uiBlocked() && !X.player.dead && !flooded
  const throttle = enabled ? Math.max(-1, Math.min(1, Number(down('forward')) - Number(down('back')) - Input.pad.mz)) : 0
  const steer = enabled ? Math.max(-1, Math.min(1, Number(down('right')) - Number(down('left')) + Input.pad.mx)) : 0
  if (b.occupied || !body.isSleeping()) {
    b.physics.step(dt, { throttle, steer, brake: !enabled || down('jump') || Input.pad.jump, parking: !b.occupied })
    if (!b.occupied && Math.hypot(v.x, v.y, v.z) < 0.18) {
      b.idle += dt
      if (b.idle > 2) body.sleep()
    } else b.idle = 0
  }
  b.wasSleeping = body.isSleeping()
  // Finite-speed aerodynamic/rolling drag; never set translation or yaw to fake driving.
  if (water && water.level > b.current.y - 0.2 && !body.isSleeping()) {
    const drag = Math.min(1, Math.max(0, water.level - b.current.y + 0.2)) * 900
    body.addForce({ x: (water.flowX - v.x) * drag, y: -v.y * drag, z: (water.flowZ - v.z) * drag }, false)
  }
  const speed = Math.hypot(v.x, v.y, v.z)
  if (!body.isSleeping()) body.addForce({ x: -v.x * speed * 0.45, y: 0, z: -v.z * speed * 0.45 }, false)
}
export function syncBuggy() {
  const b = buggy
  if (!b || b.dormant) return
  b.current.copy(b.physics.body.translation())
  b.currentQ.copy(b.physics.body.rotation())
  if (b.occupied || !b.physics.body.isSleeping()) prepareBuggyPhysicsPath(b)
  if (b.occupied) {
    const p = X.player,
      newHeading = b.yaw(),
      delta = Math.atan2(Math.sin(newHeading - b.heading), Math.cos(newHeading - b.heading))
    p.prev.copy(p.pos)
    p.pos.copy(b.local(L.driverX, L.eyeY, L.seatZ)).add(new THREE.Vector3(0, -0.7, 0))
    p.vel.copy(b.physics.body.linvel())
    p.yaw += delta
    p.body.setTranslation(p.pos, false)
    p.body.setNextKinematicTranslation(p.pos)
    p.grounded = false
    p.moving = false
    p.aiming = false
    p.invuln = Math.max(0, p.invuln - 1 / 60)
  }
  b.heading = b.yaw()
}
export function renderBuggy(alpha: number) {
  buggy?.render(alpha)
}
export function vehicleCamera(cam: THREE.PerspectiveCamera, alpha: number) {
  const b = buggy
  if (!b?.occupied) return
  placeBuggyCamera(b, cam, alpha)
}
export function toggleVehicleCamera() {
  const b = buggy
  if (!b?.occupied || uiBlocked() || X.player.dead) return false
  b.cameraMode = b.cameraMode === 'cockpit' ? 'chase' : 'cockpit'
  return true
}
export function toggleBuggyLights() {
  const b = buggy
  if (!b?.occupied || uiBlocked() || X.player.dead) return false
  b.headlights = !b.headlights
  return true
}
export function vehicleHud() {
  const b = buggy
  if (!b?.occupied) return null
  const speed = Math.round(new THREE.Vector3().copy(b.physics.body.linvel()).length() * 3.6)
  const key = (a: string) => G().settings.bindings[a]?.replace('Key', '') ?? a
  return `БАГГИ · ${speed} км/ч · ${b.suspended ? 'ГОТОВИТСЯ МЕСТНОСТЬ · ' : ''}${key('forward')}/${key('back')} — газ/реверс · ${key('left')}/${key('right')} — руль · ${key('jump')} — тормоз · ${key('vehicleCamera')} — вид: ${b.cameraMode === 'cockpit' ? 'из кабины' : 'сзади'} · ${key('flash')} — фары: ${b.headlights ? (b.lightsPowered() ? 'ВКЛ' : 'НЕДОСТУПНЫ') : 'ВЫКЛ'} · ${key('use')} — выход`
}
