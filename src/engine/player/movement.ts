import { derived } from '../../game/rules'
import { G } from '../../game/store'
import { X } from '../ctx'
import { updateHeld } from './grabbing'

import { movePlayer } from './movement/collision'
import { stepFootsteps } from './movement/footsteps'
import { uiBlocked } from './movement/gates'
import { movementIntent } from './movement/intent'
import { integrateVelocity } from './movement/velocity'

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
  const intent = movementIntent(P, s, d, blocked)
  integrateVelocity(P, s, dt, intent)
  const hs = movePlayer(P, dt)
  stepFootsteps(P, hs, dt)
  P.body.setNextKinematicTranslation({ x: P.pos.x, y: P.pos.y, z: P.pos.z })
  updateHeld()
}
