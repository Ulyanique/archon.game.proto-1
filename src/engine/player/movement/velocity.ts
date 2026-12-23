import { G, useGame } from '../../../game/store'
import { audio } from '../../audio'
import { damagePlayer } from '../../combat'
import { X } from '../../ctx'
import { down } from '../input'
import { advanceJumpAssist } from './jump-assist'

import type { movementIntent } from './intent'

export function integrateVelocity(P: typeof X.player, s: ReturnType<typeof G>, dt: number, intent: ReturnType<typeof movementIntent>) {
  const { fw, st, speed, blocked, pad } = intent
  const sy = Math.sin(P.yaw),
    cy = Math.cos(P.yaw)
  const wx = -sy * fw + cy * st,
    wz = -cy * fw - sy * st
  const accel = P.grounded ? 42 : 7
  const dvx = wx * speed - P.vel.x,
    dvz = wz * speed - P.vel.z
  const dl = Math.hypot(dvx, dvz)
  if (dl > 0.001) {
    const a = Math.min(dl, accel * dt)
    P.vel.x += (dvx / dl) * a
    P.vel.z += (dvz / dl) * a
  }
  if (P.grounded && P.vel.y <= 0) {
    if (P.fallV < -11) {
      damagePlayer((-P.fallV - 11) * 5.5)
      audio.sfx('hurt')
    }
    P.fallV = 0
  }
  const jumpRequested = !blocked && (down('jump') || pad.jump)
  if (advanceJumpAssist(P, P.grounded, jumpRequested, dt, s.stamina > 8)) {
    P.vel.y = 5.3
    useGame.setState({ stamina: s.stamina - 8 })
    P.grounded = false
  }
  if (!P.grounded) {
    P.vel.y -= 9.81 * dt
    P.fallV = Math.min(P.fallV, P.vel.y)
  } else if (P.vel.y < 0) P.vel.y = -1
}
