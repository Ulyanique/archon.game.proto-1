import { isDriving } from '../vehicles/buggy'
import { G } from '../../game/store'
import { X } from '../ctx'
import type { Engine } from '../engine'
import { Input, currentWeapon, tryFire } from '../player'
export function EngineWeaponInput(this: Engine, dt: number, ui: boolean): void {
  if (isDriving() || X.player.swimming) {
    this.fireQueued = 0
    return
  }
  const P = X.player
  const w = currentWeapon()
  if (ui || P.dead || !G().locked) return
  this.fireQueued -= dt
  const holding = Input.mouse.has(0) || Input.pad.fire
  if (w.type === 'throw') return
  if (holding && w.auto) tryFire()
  else if (this.fireQueued > 0 && !P.held) {
    tryFire()
    if (P.fireCd > 0.01) this.fireQueued = 0
  }
}
