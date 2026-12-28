import { waterSurfaceAt } from '../water/column'
import { breathe, isSwimming, swimVelocity } from '../water/swimming'
import { damagePlayer } from '../combat/damage'
import { derived } from '../../game/rules'
import { G } from '../../game/store'
import { X } from '../ctx'
import { updateHeld } from './grabbing'

import { movePlayer } from './movement/collision'
import { stepFootsteps } from './movement/footsteps'
import { uiBlocked } from './movement/gates'
import { movementIntent } from './movement/intent'
import { integrateVelocity } from './movement/velocity'
import { resetJumpAssist } from './movement/jump-assist'

export { canStand, uiBlocked } from './movement/gates'
export { lookUpdate } from './movement/look'
export { Carry } from './movement/state'

// Порядок стадий и снимок s до расхода stamina остаются прежними.
export function stepPlayer(dt: number) {
  const P = X.player
  const s = G()
  const d = derived(s.character)
  P.prev.copy(P.pos)
  P.invuln = Math.max(0, P.invuln - dt)
  P.fireCd -= dt
  P.reload = Math.max(0, P.reload - dt)
  const blocked = uiBlocked() || P.dead
  const water = waterSurfaceAt(P.pos.x, P.pos.z),
    swimming = isSwimming(P, water)
  P.swimming = swimming
  const intent = movementIntent(P, s, d, blocked, swimming)
  if (swimming && water) {
    resetJumpAssist(P)
    swimVelocity(P, water, dt, intent)
  } else integrateVelocity(P, s, dt, intent)
  const suffocation = breathe(P, water, dt)
  if (suffocation) damagePlayer(suffocation, undefined, true)
  const hs = movePlayer(P, dt)
  if (swimming) P.moving = false
  else stepFootsteps(P, hs, dt)
  P.body.setNextKinematicTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z })
  updateHeld()
}
