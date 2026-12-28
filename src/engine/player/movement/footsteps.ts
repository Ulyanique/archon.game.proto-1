import { audio } from '../../audio'
import { X, makeNoise } from '../../ctx'
import { landAt } from '../../lands'
import { stepGround } from '../../surfaces/contact'
import { footstepContact } from '../../surfaces/detection'
import { CROUCH_H, STAND_H } from '../body'

export function stepFootsteps(P: typeof X.player, hs: number, dt: number) {
  // шаги
  if (P.moving) {
    P.stepDist += hs * dt
    const stride = P.sprint ? 2.6 : 2.0
    if (P.stepDist > stride) {
      P.stepDist -= stride
      const { surface, terrain } = footstepContact(X.phys, P.pos, P.body, P.crouch ? CROUCH_H : STAND_H)
      audio.footstep(
        stepGround(surface, landAt(P.pos.x, P.pos.z), terrain),
        P.crouch ? 'crouch' : P.sprint ? 'sprint' : 'walk',
      )
      makeNoise(P.pos, P.crouch ? 3 : P.sprint ? 24 : 11)
    }
  }
}
