import * as THREE from 'three'
import { BUNKER_SPAWN, SURFACE_ENTRY_SPAWN } from '../../game/home'
import { G } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { RAPIER } from '../physics'
import { STAND_H } from '../player/body'
import { releaseHeld } from '../player/grabbing'
import { currentBoat, isBoating } from '../vehicles/boat/runtime'
import { currentBuggy, isDriving } from '../vehicles/buggy'
import { Trail, type Crumb } from './trail'
import { rescueVehicle, uprightness } from './vehicle'

const body = new RAPIER.Capsule(STAND_H - 0.05, 0.33)
const upright = { x: 0, y: 0, z: 0, w: 1 }

/** Место свободно, если капсула стоящего игрока ни во что не упирается. */
function fits(at: Crumb) {
  return !X.phys.world.intersectionWithShape(at, upright, body, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, X.player.col, X.player.body)
}

/** «Я застрял»: помнит путь пешком и на машине и возвращает на последнее надёжное место. */
export class Rescue {
  private readonly foot = new Trail()
  private readonly wheels = new Trail(5)
  private readonly wake = new Trail(6)
  private wait = 0

  reset() {
    this.foot.clear()
    this.wheels.clear()
    this.wake.clear()
    this.wait = 0
  }
  /** Раз в полсекунды, из цикла кадра: на паузе путь не пишется. */
  track(dt: number) {
    this.wait -= dt
    if (this.wait > 0 || !X.player || X.player.dead) return
    this.wait = 0.5
    const { pos, yaw, grounded, swimming, lift } = X.player
    const buggy = currentBuggy(), boat = currentBoat()
    if (boat?.occupied) {
      if (!boat.suspended && uprightness(boat) > 0.85) this.wake.add({ x: boat.current.x, y: boat.current.y, z: boat.current.z, yaw: boat.yaw() })
    } else if (buggy?.occupied) {
      if (!buggy.suspended && uprightness(buggy) > 0.9) this.wheels.add({ x: buggy.current.x, y: buggy.current.y, z: buggy.current.z, yaw: buggy.yaw() })
    } else if (grounded && !swimming && !lift) this.foot.add({ x: pos.x, y: pos.y, z: pos.z, yaw })
  }

  /** Почему сейчас нельзя; null — можно. */
  refusal(engine: Engine): string | null {
    if (X.player.dead) return 'Сейчас нельзя'
    return engine.combat ? 'В бою нельзя: сначала оторвитесь от противника' : null
  }

  use(engine: Engine): string {
    const refusal = this.refusal(engine)
    if (refusal) return refusal
    if (isBoating()) return VEHICLE_NOTE[rescueVehicle(currentBoat()!, this.wake, 0.4) ?? 'none']
    if (isDriving()) return VEHICLE_NOTE[rescueVehicle(currentBuggy()!, this.wheels, 0.9) ?? 'none']
    const crumb = this.foot.back(X.player.pos, 3, fits)
    if (crumb) {
      this.stand(engine, crumb)
      return 'Вы вернулись на несколько шагов назад'
    }
    this.stand(engine, this.start(engine))
    return 'Вы вернулись в начало'
  }

  private start(engine: Engine): Crumb {
    const scene = engine.sceneRuntime?.spawn
    if (scene) return { ...scene, y: scene.y + 0.95 }
    const spawn = G().flags.bunker_mode === true ? BUNKER_SPAWN : SURFACE_ENTRY_SPAWN
    return { ...spawn, y: spawn.y + 0.95 }
  }
  private stand(engine: Engine, at: Crumb) {
    const { player } = X
    if (player.held) releaseHeld(false)
    if (!engine.sceneRuntime && G().flags.editor_level_preview !== true) X.world.warm(at.x, at.z, 1)
    const hit = X.phys.raycast(new THREE.Vector3(at.x, at.y + 0.4, at.z), new THREE.Vector3(0, -1, 0), 4, player.body, (c) => !c.isSensor())
    player.pos.set(at.x, hit ? hit.point.y + 0.95 : at.y, at.z)
    player.prev.copy(player.pos)
    player.vel.set(0, 0, 0)
    player.yaw = at.yaw
    player.fallV = 0
    player.swimming = false
    player.invuln = Math.max(player.invuln, 1.5)
    player.body.setTranslation(player.pos, true)
    player.body.setNextKinematicTranslation(player.pos)
  }
}

const VEHICLE_NOTE = {
  righted: 'Машина снова стоит ровно',
  back: 'Машина вернулась по своему следу',
  none: 'Здесь машина стоит свободно: попробуйте выехать или выйти',
}
