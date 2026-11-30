import * as THREE from 'three'
import { G, useGame } from '../../../game/store'
import { X } from '../../ctx'
import { down, Input } from '../../player/input'
import { uiBlocked } from '../../player/movement/gates'
import { HARBORS, berth } from '../../harbor/layout'
import { boatPhysics } from './physics'
import { boatModel } from './model'
import { BOAT } from './config'
import { placeVehicleCamera } from '../camera'
import { releaseHeld } from '../../player/grabbing'
import { RAPIER } from '../../physics'
export interface BoatSave {
  pos: [number, number, number]
  rotation: [number, number, number, number]
  occupied: boolean
  moored: boolean
  port: number
  cameraMode: 'cockpit' | 'chase'
}
const initial = (): BoatSave => ({
  pos: [BOAT.spawn.x, BOAT.spawn.y, BOAT.spawn.z],
  rotation: [0, Math.sin(Math.PI / 4), 0, Math.cos(Math.PI / 4)],
  occupied: false,
  moored: true,
  port: 0,
  cameraMode: 'chase',
})
let saved: BoatSave = initial()
class Boat {
  physics
  model = boatModel()
  current = new THREE.Vector3()
  prev = new THREE.Vector3()
  currentQ = new THREE.Quaternion()
  prevQ = new THREE.Quaternion()
  occupied = false
  moored = true
  port = 0
  cameraMode: 'cockpit' | 'chase' = 'chase'
  heading = 0
  constructor(s: BoatSave) {
    this.physics = boatPhysics(X.phys, ...s.pos)
    this.physics.body.setRotation({ x: s.rotation[0], y: s.rotation[1], z: s.rotation[2], w: s.rotation[3] }, true)
    this.current.fromArray(s.pos)
    this.prev.copy(this.current)
    this.currentQ.fromArray(s.rotation)
    this.prevQ.copy(this.currentQ)
    this.occupied = s.occupied
    this.moored = s.moored
    this.port = s.port
    this.cameraMode = s.cameraMode
    this.heading = this.yaw()
    X.scene.add(this.model.group, this.model.ropes)
    for (let i = 0; i < this.physics.body.numColliders(); i++) X.phys.owners.get(this.physics.body.collider(i).handle)!.ref = this
  }
  yaw() {
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(this.currentQ)
    return Math.atan2(f.x, f.z)
  }
  local(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyQuaternion(this.currentQ).add(this.current)
  }
  save(): BoatSave {
    return {
      pos: this.current.toArray() as BoatSave['pos'],
      rotation: this.currentQ.toArray() as BoatSave['rotation'],
      occupied: this.occupied,
      moored: this.moored,
      port: this.port,
      cameraMode: this.cameraMode,
    }
  }
  dispose() {
    X.scene.remove(this.model.group, this.model.ropes)
    this.model.dispose()
    this.physics.dispose()
  }
}
let boat: Boat | null = null
export const currentBoat = () => boat
export const isBoating = () => !!boat?.occupied
export function clearBoat() {
  if (boat?.occupied) X.player.col.setEnabled(true)
  boat?.dispose()
  boat = null
  X.interactables = X.interactables.filter((i) => i.id !== BOAT.id)
}
export function validBoatSave(s: unknown): s is BoatSave {
  const b = s as BoatSave
  return (
    !!b &&
    Array.isArray(b.pos) &&
    b.pos.length === 3 &&
    b.pos.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6) &&
    Array.isArray(b.rotation) &&
    b.rotation.length === 4 &&
    b.rotation.every(Number.isFinite) &&
    Math.abs(Math.hypot(...b.rotation) - 1) < 0.01 &&
    typeof b.occupied === 'boolean' &&
    typeof b.moored === 'boolean' &&
    Number.isInteger(b.port) &&
    b.port >= 0 &&
    b.port < HARBORS.length &&
    (b.cameraMode === 'cockpit' || b.cameraMode === 'chase')
  )
}
export function resetBoat(s?: unknown) {
  clearBoat()
  saved = validBoatSave(s) ? structuredClone(s) : initial()
  ensureBoat()
  if (boat?.occupied) {
    boat.occupied = false
    enterBoat()
  }
}
export const saveBoat = () => boat?.save() ?? structuredClone(saved)
function ensureBoat() {
  if (boat || !X.player) return
  if (!saved.occupied && Math.hypot(X.player.pos.x - saved.pos[0], X.player.pos.z - saved.pos[2]) > 160) return
  X.world.warm(saved.pos[0], saved.pos[2], 1)
  boat = new Boat(saved)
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
  if (X.player.held) releaseHeld(false)
  b.occupied = true
  b.physics.body.collider(0).setMass(BOAT.mass + BOAT.driverMass)
  b.physics.body.recomputeMassPropertiesFromColliders()
  X.player.col.setEnabled(false)
  X.player.swimming = false
  X.player.yaw = b.yaw() + Math.PI
  X.player.pitch = 0
  syncBoat()
  G().note('Катер: W/S — ход/реверс, A/D — поворот, Space — швартовы у причала, V — камера, E — выход.', 'good')
  return true
}
export function toggleMooring() {
  const b = boat
  if (!b?.occupied) return false
  if (b.moored) {
    b.moored = false
    G().note('Швартовы отданы. Малый ход от причала.')
    return true
  }
  const h = HARBORS.findIndex((h) => Math.hypot(b.current.x - berth(h).x, b.current.z - berth(h).z) < 1.2)
  if (h < 0 || new THREE.Vector3().copy(b.physics.body.linvel()).length() > 0.6) {
    G().note('Подведите катер к причалу и сбросьте скорость ниже 0.6 м/с', 'warn')
    return true
  }
  const dyaw = Math.abs(Math.atan2(Math.sin(b.yaw() - Math.PI / 2), Math.cos(b.yaw() - Math.PI / 2)))
  if (dyaw > 0.45) {
    G().note('Выровняйте катер вдоль причала, носом на восток', 'warn')
    return true
  }
  b.port = h
  b.moored = true
  G().note('Носовой и кормовой швартовы закреплены. Можно выйти.', 'good')
  return true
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
  X.world.warm(h.x + 14, h.z, 1)
  for (const x of [h.x + 14, h.x + 12.5, h.x + 15.5]) {
    const target = new THREE.Vector3(x, h.y + 0.95, h.z),
      capsule = new RAPIER.Capsule(0.55, 0.35)
    if (X.phys.world.intersectionWithShape(target, { x: 0, y: 0, z: 0, w: 1 }, capsule, undefined, undefined, p.col, b.physics.body))
      continue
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
  if (!X.world.physReady(b.current.x, b.current.z)) X.world.warm(b.current.x, b.current.z, 1)
  b.prev.copy(b.current)
  b.prevQ.copy(b.currentQ)
  if (b.occupied && X.player.dead) {
    b.occupied = false
    b.physics.body.collider(0).setMass(BOAT.mass)
    b.physics.body.recomputeMassPropertiesFromColliders()
    X.player.col.setEnabled(true)
  }
  const enabled = b.occupied && !uiBlocked() && !X.player.dead && !b.moored
  b.physics.step(dt, {
    throttle: enabled ? Math.max(-1, Math.min(1, Number(down('forward')) - Number(down('back')) - Input.pad.mz)) : 0,
    steer: enabled ? Math.max(-1, Math.min(1, Number(down('right')) - Number(down('left')) + Input.pad.mx)) : 0,
  })
  if (b.moored) {
    const h = HARBORS[b.port],
      a = berth(h),
      body = b.physics.body,
      q = new THREE.Quaternion().copy(body.rotation()),
      origin = new THREE.Vector3().copy(body.translation()),
      v = body.linvel(),
      w = body.angvel()
    for (const z of [-1.6, 1.6]) {
      const r = new THREE.Vector3(0.75, 0.4, z).applyQuaternion(q),
        at = origin.clone().add(r),
        anchor = new THREE.Vector3(a.x + z, h.y + 0.1, h.z + 0.92),
        d = anchor.clone().sub(at),
        length = d.length()
      if (length > 0.6) {
        d.divideScalar(length)
        const speed = (v.x + w.y * r.z - w.z * r.y) * d.x + (v.y + w.z * r.x - w.x * r.z) * d.y + (v.z + w.x * r.y - w.y * r.x) * d.z
        const tension = Math.max(0, Math.min(5000, (length - 0.6) * 1800 - speed * 250))
        body.addForceAtPoint(d.multiplyScalar(tension), at, true)
      }
    }
  }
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
  const b = boat
  if (!b) return
  b.model.motor.rotation.y = b.physics.steering
  b.model.group.position.lerpVectors(b.prev, b.current, alpha)
  b.model.group.quaternion.slerpQuaternions(b.prevQ, b.currentQ, alpha)
  b.model.ropes.visible = b.moored
  if (b.moored) {
    const h = HARBORS[b.port],
      a = berth(h),
      v = b.model.ropes.geometry.attributes.position
    for (const [i, z] of [-1.6, 1.6].entries()) {
      const p = b.local(0.75, 0.4, z)
      v.setXYZ(i * 2, p.x, p.y, p.z)
      v.setXYZ(i * 2 + 1, a.x + z, h.y + 0.1, h.z + 0.92)
    }
    v.needsUpdate = true
  }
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
  const b = boat
  if (!b?.occupied) return null
  const key = (a: string) => G().settings.bindings[a]?.replace('Key', '') ?? a
  const nearest = HARBORS.map((h) => {
    const a = berth(h)
    return { a, d: Math.hypot(a.x - b.current.x, a.z - b.current.z) }
  }).sort((a, b) => a.d - b.d)[0]
  const bearing = (Math.round((Math.atan2(nearest.a.x - b.current.x, -(nearest.a.z - b.current.z)) * 180) / Math.PI) + 360) % 360
  return `КАТЕР · ${Math.round(new THREE.Vector3().copy(b.physics.body.linvel()).length() * 3.6)} км/ч · ${b.moored ? 'ШВАРТОВЫ' : 'ХОД'}${b.physics.shallow ? ' · МЕЛКО' : ''} · ${key('forward')}/${key('back')} ход/реверс · ${key('left')}/${key('right')} руль · ${key('jump')} швартовы · ${key('vehicleCamera')} вид · ${key('use')} выход · ПРИЧАЛ ${Math.round(nearest.d)} м / ${bearing}°`
}
