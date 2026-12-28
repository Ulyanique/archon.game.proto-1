import { audio } from '../audio'
import { cameraTrauma } from '../camera-trauma'
import { removeProp } from '../interact/props'
import { clearBoat, resetBoat } from '../vehicles/boat/runtime'
import { mineSectionAt } from '../subsurface/layout'
import { MAX_AIR } from '../water/config'
import * as THREE from 'three'
import { clearBuggy, resetBuggy } from '../vehicles/buggy'
import { clearSubmarine } from '../vehicles/submarine/runtime'
import { clearHelicopter } from '../vehicles/helicopter/runtime'
import { G, useGame } from '../../game/store'
import { spawnCompanion } from '../actors'
import { X } from '../ctx'
import { clearActorSpatialIndex } from '../actors/spatial-index'
import type { Engine } from '../engine'
import { WorldEvents } from '../events'
import { navReset } from '../navgrid'
import { heightAt } from '../terrain'
import { resetEye } from '../light/eye'
import { resetLight } from '../light/state'
import { resetJumpAssist } from '../player/movement/jump-assist'
export function EngineReset(
  this: Engine,
  p: { x: number; y: number; z: number; yaw: number; pitch: number },
  propMods: Record<string, [number, number, number]>,
): void {
  audio.vehicleEngine(null, true)
  cameraTrauma.reset()
  this.storm.reset()
  clearBoat()
  clearBuggy()
  // Подлодка пересоздаётся степпером, когда готова местность; без очистки её интерактив терялся.
  clearSubmarine()
  clearHelicopter()
  // очистка мира
  this.chunkActivations.clear()
  X.world.clearAll()
  for (const a of [...X.actors]) a.dispose()
  X.actors = []
  clearActorSpatialIndex()
  X.interactables = []
  this.lanterns.reset()
  this.rescue.reset()
  this.photo.stop()
  resetLight()
  resetEye(X.renderer)
  for (const prop of [...X.props]) removeProp(prop)
  X.projectiles.forEach((q) => X.scene.remove(q.mesh))
  X.projectiles = []
  X.propMods = { ...propMods }
  navReset()
  const gy = this.sceneRuntime ? p.y : heightAt(p.x, p.z)
  const P = X.player
  P.swimming = false
  P.air = MAX_AIR
  P.drownT = 0
  P.dead = false
  P.held = null
  P.vel.set(0, 0, 0)
  // Snapshot stores feet (centre minus 0.9). A validated underground point must
  // retain its level: a ray from the sky would hit six roofs above the saved floor.
  const underground = !this.sceneRuntime && Number.isFinite(p.y) && p.y < gy - 2 && !!mineSectionAt(p.x, p.y + 0.9, p.z)
  const floorHint = Number.isFinite(p.y) && (this.sceneRuntime || p.y !== 0 || Math.abs(gy) < 0.5) ? p.y : gy
  P.pos.set(p.x, underground ? p.y + 0.9 : floorHint + 1.2, p.z)
  P.prev.copy(P.pos)
  P.yaw = p.yaw
  P.pitch = p.pitch
  P.crouch = false
  P.col.setHalfHeight(0.55)
  P.body.setTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, true)
  P.invuln = 2
  P.jam = false
  P.reload = 0
  if (!this.sceneRuntime) X.world.setStreamingLimit(G().flags.bunker_mode ? 1 : null)
  const editorPreview = G().flags.editor_level_preview === true
  if (!editorPreview) X.world.warm(p.x, p.z, 1)
  for (let i = 0; i < 256 && this.chunkActivations.size > 0; i++) this.chunkActivations.update(64)
  // Внутри многоэтажных зданий и под крышей сначала ищем пол своего этажа локальным
  // лучом ниже потолка, чтобы луч с неба не выбрасывал игрока на кровлю.
  const rayFilter = (c: { handle: number }) => X.phys.owners.get(c.handle)?.kind !== 'actor'
  const localHit = !underground
    ? X.phys.raycast(new THREE.Vector3(p.x, floorHint + 1.8, p.z), new THREE.Vector3(0, -1, 0), 3.5, undefined, rayFilter)
    : null
  const hit =
    localHit ?? (!this.sceneRuntime ? X.phys.raycast(new THREE.Vector3(p.x, gy + 60, p.z), new THREE.Vector3(0, -1, 0), 200, undefined, rayFilter) : null)
  if (hit && !underground) {
    P.pos.y = hit.point.y + 0.95
    P.prev.copy(P.pos)
    P.body.setTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, true)
  }
  P.body.setNextKinematicTranslation(P.pos)
  P.fallV = 0
  P.lean = 0
  resetJumpAssist(P)
  P.grounded = false
  // Багги и лодка стоят в открытом мире; в авторской сцене есть только то, что поставил автор.
  if (!this.sceneRuntime) {
    resetBuggy()
    resetBoat()
  }
  if (!this.sceneRuntime && G().companion.active) spawnCompanion()
  this.startPos.set(p.x, p.y, p.z)
  this.events = new WorldEvents()
  this.running = true
  useGame.setState({ screen: 'game' })
  this.acc = 0
  X.now = 0
  this.last = performance.now()
}
