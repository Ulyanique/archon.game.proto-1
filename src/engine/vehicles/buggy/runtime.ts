import { placeBuggyCamera } from './camera'
import { waterAt } from '../../water/column'
import * as THREE from 'three'
import { G } from '../../../game/store'
import { X } from '../../ctx'
import { Input, down } from '../../player/input'
import { uiBlocked } from '../../player/movement/gates'
import { BUGGY } from './config'
import { Buggy, type BuggySave } from './instance'
import { enterBuggy, exitBuggy, registerBuggy } from './access'

let buggy: Buggy | null = null
export const currentBuggy = () => buggy
export const isDriving = () => !!buggy?.occupied
export function clearBuggy() {
  if (!buggy) return
  X.player.col.setEnabled(true)
  X.interactables = X.interactables.filter((i) => i.id !== BUGGY.id)
  buggy.dispose()
  buggy = null
}
function valid(save: unknown): save is BuggySave {
  if (!save || typeof save !== 'object') return false
  const s = save as BuggySave
  return (
    Array.isArray(s.pos) &&
    s.pos.length === 3 &&
    s.pos.every(Number.isFinite) &&
    Array.isArray(s.rotation) &&
    s.rotation.length === 4 &&
    s.rotation.every(Number.isFinite) &&
    Math.abs(Math.hypot(...s.rotation) - 1) < 0.01
  )
}
export function resetBuggy(save?: unknown) {
  clearBuggy()
  buggy = new Buggy(valid(save) ? save : undefined)
  registerBuggy(buggy)
  if (valid(save) && save.occupied) enterBuggy(buggy)
}
export const saveBuggy = () => buggy?.save()
export const useBuggy = () => (buggy?.occupied ? (exitBuggy(buggy), true) : false)
export function stepBuggy(dt: number) {
  const b = buggy
  if (!b) return
  const distance = b.current.distanceTo(X.player.pos)
  if (!b.occupied && distance > 110) {
    if (!b.dormant) {
      b.physics.body.setEnabled(false)
      b.dormant = true
    }
    return
  }
  if (b.dormant) {
    X.world.warm(b.current.x, b.current.z, 1)
    b.physics.body.setEnabled(true)
    b.dormant = false
  }
  const body = b.physics.body,
    v = body.linvel()
  if (b.wasSleeping && !body.isSleeping()) b.idle = 0
  body.resetForces(false)
  const next = { x: b.current.x + v.x * 0.6, z: b.current.z + v.z * 0.6 }
  if (!X.world.physReady(next.x, next.z)) X.world.warm(next.x, next.z, 1)
  b.prev.copy(b.current)
  b.prevQ.copy(b.currentQ)
  if (b.occupied && X.player.dead) {
    b.occupied = false
    X.player.col.setEnabled(true)
  }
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
  if (b.occupied) {
    const p = X.player,
      newHeading = b.yaw(),
      delta = Math.atan2(Math.sin(newHeading - b.heading), Math.cos(newHeading - b.heading))
    p.prev.copy(p.pos)
    p.pos.copy(b.local(-0.25, 0.72, -0.08)).add(new THREE.Vector3(0, -0.7, 0))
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
export function vehicleHud() {
  const b = buggy
  if (!b?.occupied) return null
  const speed = Math.round(new THREE.Vector3().copy(b.physics.body.linvel()).length() * 3.6)
  const key = (a: string) => G().settings.bindings[a]?.replace('Key', '') ?? a
  return `БАГГИ · ${speed} км/ч · ${key('forward')}/${key('back')} — газ/реверс · ${key('left')}/${key('right')} — руль · ${key('jump')} — тормоз · ${key('vehicleCamera')} — вид: ${b.cameraMode === 'cockpit' ? 'из кабины' : 'сзади'} · ${key('use')} — выход`
}
