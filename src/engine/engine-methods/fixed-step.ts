import { waterSurfaceAt } from '../water/column'
import { stepWaves } from '../water/state'
import { breathe, MAX_AIR } from '../water/swimming'
import { damagePlayer } from '../combat/damage'
import { isSealedCabin, isDriving, stepVehicles, syncVehicles } from '../vehicles'
import { stepProjectiles } from '../combat'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { stepPropLogic, syncProps, updateDoors, updateLifts, updateSecrets } from '../interact'
import { stepPlayer } from '../player'
import { G } from '../../game/store'
import { rebuildActorSpatialIndex } from '../actors/spatial-index'
export function EngineFixedStep(this: Engine, dt: number): void {
  X.now += dt
  if (G().flags.editor_level_preview === true) {
    updateDoors(dt)
    updateLifts(dt)
    this.sceneRuntime?.step(dt)
    stepPlayer(dt)
    this.stepEditorLevelTriggers()
    rebuildActorSpatialIndex(X.actors)
    for (const actor of X.actors) actor.update(dt)
    stepProjectiles(dt)
    stepPropLogic(dt)
    X.phys.step()
    syncProps()
    return
  }
  updateLifts(dt)
  updateDoors(dt)
  updateSecrets(dt)
  stepWaves(dt, X.atmo?.storm ?? 0)
  stepVehicles(dt)
  const p = X.player,
    driving = isDriving()
  const walkingReady = X.world.physicsCoverageReady(p.pos.x, p.pos.z, 0.4, p.vel.x * dt, p.vel.z * dt)
  if (!driving && walkingReady) stepPlayer(dt)
  else {
    if (!driving) {
      // Incremental construction must not turn a missing collider into a lethal fall.
      // Keep actual motion/fall history; resume only when the footprint is supported.
      p.prev.copy(p.pos)
      p.moving = false
      p.body.setNextKinematicTranslation(p.pos)
    }
    // В герметичной кабине (подлодка) воздух не убывает: сиденье ниже уровня воды, но дыхание из корпуса.
    if (isSealedCabin()) {
      p.air = MAX_AIR
      p.drownT = 0
    } else {
      const dmg = breathe(p, waterSurfaceAt(p.pos.x, p.pos.z), dt)
      if (dmg) damagePlayer(dmg, undefined, true)
    }
  }
  const P = X.player
  rebuildActorSpatialIndex(X.actors)
  for (const a of X.actors) {
    const dx = a.pos.x - P.pos.x,
      dy = a.pos.y - P.pos.y,
      dz = a.pos.z - P.pos.z
    if (a.kind === 'companion' || dx * dx + dy * dy + dz * dz < 120 * 120) a.update(dt)
  }
  stepProjectiles(dt)
  stepPropLogic(dt)
  X.phys.step()
  syncVehicles()
  syncProps()
  X.noises = X.noises.filter((n) => X.now - n.t < 1.2)
  this.tutorial()
  this.events.update()
}
