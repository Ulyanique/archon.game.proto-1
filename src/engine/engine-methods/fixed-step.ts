import { waterAt } from '../water/column'
import { breathe } from '../water/swimming'
import { damagePlayer } from '../combat/damage'
import { isDriving, stepVehicles, syncVehicles } from '../vehicles'
import { stepProjectiles } from '../combat'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { stepPropLogic, syncProps, updateDoors, updateLifts, updateSecrets } from '../interact'
import { stepPlayer } from '../player'
export function EngineFixedStep(this: Engine, dt: number): void {
  X.now += dt
  updateLifts(dt)
  updateDoors(dt)
  updateSecrets(dt)
  stepVehicles(dt)
  if (!isDriving()) stepPlayer(dt)
  else {
    const p = X.player,
      dmg = breathe(p, waterAt(p.pos.x, p.pos.z), dt)
    if (dmg) damagePlayer(dmg, undefined, true)
  }
  const P = X.player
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
