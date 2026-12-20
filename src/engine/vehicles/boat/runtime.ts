import * as THREE from 'three'
import { G, useGame } from '../../../game/store'
import { X } from '../../ctx'
import { down, Input } from '../../player/input'
import { uiBlocked } from '../../player/movement/gates'
import { HARBORS } from '../../harbor/layout'
import { BOAT } from './config'
import { placeVehicleCamera } from '../camera'
import { releaseHeld } from '../../player/grabbing'
import { vehicleEgressClear } from '../egress'
import { validBoatSave, type BoatSave } from './save'
import { Boat, initialBoatSave } from './entity'
import { applyMooringForces, renderBoatState, toggleBoatMooring } from './mooring'
import { formatBoatHud } from './hud'
export { validBoatSave, type BoatSave } from './save'

let saved: BoatSave = initialBoatSave()
let boat: Boat | null = null
export const currentBoat = () => boat
export const isBoating = () => !!boat?.occupied

export function clearBoat() {
  X.world?.cancelPhysicsPreparation(BOAT.id)
  if (boat?.occupied) X.player.col.setEnabled(true)
  boat?.dispose()
  boat = null
  X.interactables = X.interactables.filter((i) => i.id !== BOAT.id)
}

export function resetBoat(s?: unknown) {
  clearBoat()
  saved = validBoatSave(s) ? structuredClone(s) : initialBoatSave()
  ensureBoat(true)
}

export const saveBoat = () => boat?.save() ?? structuredClone(saved)

function ensureBoat(restoring = false) {
  if (boat || !X.player) return
  if (!saved.occupied && Math.hypot(X.player.pos.x - saved.pos[0], X.player.pos.z - saved.pos[2]) > 160) {
    X.world.cancelPhysicsPreparation(BOAT.id)
    return
  }
  // Loading an occupied boat is an explicit loading-screen boundary. Ordinary
  // approach never calls warm: no body exists until the budgeted neighbourhood is safe.
  if (restoring && saved.occupied) X.world.warm(saved.pos[0], saved.pos[2], 1)
  if (!X.world.preparePhysics(BOAT.id, saved.pos[0], saved.pos[2], 1)) return
  boat = new Boat(saved)
  if (saved.occupied) seatBoat(boat, true)
  X.interactables.push({
    id: BOAT.id,
    kind: 'vehicle',
    radius: 1,
    pos: () => boat?.local(0.75, 0.6, -0.8) ?? new THREE.Vector3(),
    prompt: () => (boat?.occupied ? null : 'Сесть в рабочий катер'),
    act: () => enterBoat(),
  })
}

export function enterBoat() {
  const b = boat
  if (!b || b.occupied || X.player.dead) return false
  if (new THREE.Vector3().copy(b.physics.body.linvel()).length() > 1.5) {
    G().note('Дождитесь остановки катера', 'warn')
    return false
  }
  seatBoat(b, false)
  return true
}

function seatBoat(b: Boat, restoring: boolean) {
  if (X.player.held) releaseHeld(false)
  b.occupied = true
  b.physics.body.collider(0).setMass(BOAT.mass + BOAT.driverMass)
  b.physics.body.recomputeMassPropertiesFromColliders()
  X.player.col.setEnabled(false)
  X.player.swimming = false
  if (!restoring) {
    X.player.yaw = b.yaw() + Math.PI
    X.player.pitch = 0
  }
  syncBoat()
  if (!restoring) G().note('Катер: W/S — ход/реверс, A/D — поворот, Space — швартовы у причала, V — камера, E — выход.', 'good')
}

export function toggleMooring() {
  return boat?.occupied ? toggleBoatMooring(boat) : false
}

export function useBoat() {
  const b = boat
  if (!b?.occupied) return false
  if (!b.moored || new THREE.Vector3().copy(b.physics.body.linvel()).length() > 1.2) {
    G().note('Для безопасного выхода остановитесь и закрепите швартовы у причала', 'warn')
    return true
  }
  const p = X.player,
    h = HARBORS[b.port]
  if (b.suspended || !X.world.physReady(h.x + 14, h.z)) {
    G().note('Подготавливается настил причала. Дождитесь загрузки берега.', 'warn')
    return true
  }
  for (const x of [h.x + 14, h.x + 12.5, h.x + 15.5]) {
    const target = new THREE.Vector3(x, h.y + 0.95, h.z)
    // Abstract step over this boat's gunwale at dock standing height.
    if (!vehicleEgressClear(b.physics.body, b.local(...BOAT.seat).setY(target.y), target)) continue
    b.occupied = false
    b.physics.body.collider(0).setMass(BOAT.mass)
    b.physics.body.recomputeMassPropertiesFromColliders()
    p.col.setEnabled(true)
    p.pos.copy(target)
    p.prev.copy(target)
    p.vel.set(0, 0, 0)
    p.body.setTranslation(target, true)
    p.body.setNextKinematicTranslation(target)
    p.grounded = true
    p.swimming = false
    p.invuln = 1
    useGame.setState({ hudMsg: null })
    return true
  }
  G().note('Место схода занято. Освободите причал.', 'warn')
  return true
}

export function stepBoat(dt: number) {
  ensureBoat()
  const b = boat
  if (!b) return
  if (!b.occupied && b.current.distanceTo(X.player.pos) > 190) {
    saved = b.save()
    clearBoat()
    return
  }
  if (b.occupied && X.player.dead) {
    b.occupied = false
    b.physics.body.collider(0).setMass(BOAT.mass)
    b.physics.body.recomputeMassPropertiesFromColliders()
    X.player.col.setEnabled(true)
  }
  const v = b.physics.body.linvel()
  X.world.preparePhysics(BOAT.id, b.current.x + v.x * 0.6, b.current.z + v.z * 0.6, 1)
  // Cover the rotated hull AND the next fixed-step displacement, including a restored velocity.
  const ready = X.world.physicsCoverageReady(b.current.x, b.current.z, 3.2, v.x * dt, v.z * dt)
  if (b.suspended !== !ready) {
    b.suspended = !ready
    b.physics.body.setEnabled(ready)
  }
  if (!ready) {
    b.prev.copy(b.current)
    b.prevQ.copy(b.currentQ)
    return
  }
  b.prev.copy(b.current)
  b.prevQ.copy(b.currentQ)
  const enabled = b.occupied && !uiBlocked() && !X.player.dead && !b.moored
  b.physics.step(dt, {
    throttle: enabled ? Math.max(-1, Math.min(1, Number(down('forward')) - Number(down('back')) - Input.pad.mz)) : 0,
    steer: enabled ? Math.max(-1, Math.min(1, Number(down('right')) - Number(down('left')) + Input.pad.mx)) : 0,
  })
  if (b.moored) applyMooringForces(b)
}

export function syncBoat() {
  const b = boat
  if (!b) return
  b.current.copy(b.physics.body.translation())
  b.currentQ.copy(b.physics.body.rotation())
  if (b.occupied) {
    const p = X.player,
      heading = b.yaw()
    p.yaw += Math.atan2(Math.sin(heading - b.heading), Math.cos(heading - b.heading))
    p.prev.copy(p.pos)
    p.pos.copy(b.local(...BOAT.seat)).add(new THREE.Vector3(0, -0.7, 0))
    p.vel.copy(b.physics.body.linvel())
    p.body.setTranslation(p.pos, false)
    p.body.setNextKinematicTranslation(p.pos)
    p.grounded = false
    p.swimming = false
    p.aiming = p.moving = false
    p.invuln = Math.max(0, p.invuln - 1 / 60)
  }
  b.heading = b.yaw()
}

export function renderBoat(alpha: number) {
  if (boat) renderBoatState(boat, alpha)
}

export function boatCamera(cam: THREE.PerspectiveCamera, alpha: number) {
  if (boat?.occupied) placeVehicleCamera(boat, cam, alpha, { seat: BOAT.seat, chase: 8, anchor: 1.1 })
}

export function toggleBoatCamera() {
  if (!boat?.occupied || uiBlocked()) return false
  boat.cameraMode = boat.cameraMode === 'chase' ? 'cockpit' : 'chase'
  return true
}

export function boatHud() {
  return boat?.occupied ? formatBoatHud(boat) : null
}
