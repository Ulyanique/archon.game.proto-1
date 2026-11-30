import { audio } from '../audio'
import { removeProp } from '../interact/props'
import { clearBoat, resetBoat } from '../vehicles/boat/runtime'
import { mineSectionAt } from '../subsurface/layout'
import { MAX_AIR } from '../water/config'
import * as THREE from 'three'
import { clearBuggy, resetBuggy } from '../vehicles/buggy'
import { G, useGame } from '../../game/store'
import { spawnCompanion } from '../actors'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { WorldEvents } from '../events'
import { navReset } from '../navgrid'
import { heightAt } from '../terrain'
export function EngineReset(
  this: Engine,
  p: { x: number; y: number; z: number; yaw: number; pitch: number },
  propMods: Record<string, [number, number, number]>,
): void {
  audio.vehicleEngine(null, true)
  clearBoat()
  clearBuggy()
  // очистка мира
  X.world.clearAll()
  for (const a of [...X.actors]) a.dispose()
  X.actors = []
  X.interactables = []
  for (const prop of [...X.props]) removeProp(prop)
  X.projectiles.forEach((q) => X.scene.remove(q.mesh))
  X.projectiles = []
  X.propMods = { ...propMods }
  navReset()
  const gy = heightAt(p.x, p.z)
  const P = X.player
  P.swimming = false
  P.air = MAX_AIR
  P.drownT = 0
  P.dead = false
  P.held = null
  P.vel.set(0, 0, 0)
  // Snapshot stores feet (centre minus 0.9). A validated underground point must
  // retain its level: a ray from the sky would hit six roofs above the saved floor.
  const underground = Number.isFinite(p.y) && p.y < gy - 2 && !!mineSectionAt(p.x, p.y + 0.9, p.z)
  P.pos.set(p.x, underground ? p.y + 0.9 : (p.y || gy) + 1.2, p.z)
  P.prev.copy(P.pos)
  P.yaw = p.yaw
  P.pitch = p.pitch
  P.crouch = false
  P.col.setHalfHeight(0.55)
  P.body.setTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, true)
  P.invuln = 2
  P.jam = false
  P.reload = 0
  X.world.warm(p.x, p.z, 1)
  // чтобы игрок не провалился сквозь террейн, ставим его над поверхностью
  const hit = X.phys.raycast(
    new THREE.Vector3(p.x, gy + 60, p.z),
    new THREE.Vector3(0, -1, 0),
    200,
    undefined,
    (c) => X.phys.owners.get(c.handle)?.kind !== 'actor',
  )
  if (hit && !underground) {
    P.pos.y = hit.point.y + 0.95
    P.prev.copy(P.pos)
    P.body.setTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z }, true)
  }
  P.body.setNextKinematicTranslation(P.pos)
  P.fallV = 0
  P.grounded = false
  resetBuggy()
  resetBoat()
  if (G().companion.active) spawnCompanion()
  this.startPos.set(p.x, p.y, p.z)
  this.events = new WorldEvents()
  this.running = true
  useGame.setState({ screen: 'game' })
  this.acc = 0
  X.now = 0
  this.last = performance.now()
}
