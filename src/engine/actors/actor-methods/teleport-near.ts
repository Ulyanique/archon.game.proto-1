import { X } from '../../ctx'
import { isWalkable, navLevelAt } from '../../navgrid'
import { updateActorSpatialIndex } from '../spatial-index'
import type { Actor } from '../actor'
export function ActorTeleportNear(this: Actor): void {
  const P = X.player
  const baseA = P.yaw + Math.PI + (Math.random() - 0.5)
  const lvl = navLevelAt(P.pos.x, P.pos.z, P.pos.y - 0.92)
  let tx = P.pos.x + Math.sin(baseA) * 3,
    tz = P.pos.z + Math.cos(baseA) * 3
  if (lvl > 0 && !isWalkable(tx, tz, lvl)) {
    let found = false
    for (const r of [2.2, 1.5, 0.9]) {
      for (let k = 0; k < 8; k++) {
        const a = baseA + (k * Math.PI) / 4
        const nx = P.pos.x + Math.sin(a) * r,
          nz = P.pos.z + Math.cos(a) * r
        if (isWalkable(nx, nz, lvl)) {
          tx = nx
          tz = nz
          found = true
          break
        }
      }
      if (found) break
    }
    if (!found) {
      tx = P.pos.x
      tz = P.pos.z
    }
  }
  const ty = lvl > 0 ? P.pos.y - 0.85 : P.pos.y + 0.3
  this.pos.set(tx, ty, tz)
  updateActorSpatialIndex(this)
  this.prev.copy(this.pos)
  this.vy = 0
  this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + this.cOff, z: this.pos.z })
  this.body.setTranslation({ x: this.pos.x, y: this.pos.y + this.cOff, z: this.pos.z }, true)
}
