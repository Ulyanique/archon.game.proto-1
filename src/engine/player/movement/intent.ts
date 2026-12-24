import { derived } from '../../../game/rules'
import { G } from '../../../game/store'
import { X } from '../../ctx'
import { CROUCH_H, STAND_H } from '../body'
import { Input, down } from '../input'
import { weather, windPace } from '../../weather/state'

import { canStand } from './gates'
import { Carry } from './state'

export function movementIntent(
  P: typeof X.player,
  s: ReturnType<typeof G>,
  d: ReturnType<typeof derived>,
  blocked: boolean,
  swimming = false,
) {
  const pad = Input.pad
  let fw = blocked ? 0 : (down('forward') ? 1 : 0) - (down('back') ? 1 : 0) + -pad.mz
  let st = blocked ? 0 : (down('right') ? 1 : 0) - (down('left') ? 1 : 0) + pad.mx
  const len = Math.hypot(fw, st)
  if (len > 1) {
    fw /= len
    st /= len
  }
  const wantCrouch = !swimming && !blocked && (down('crouch') || pad.crouch)
  if (wantCrouch && !P.crouch) {
    P.crouch = true
    P.col.setHalfHeight(CROUCH_H)
    P.pos.y -= 0.3
    P.prev.y -= 0.3
  } else if (!wantCrouch && P.crouch && canStand()) {
    P.crouch = false
    P.col.setHalfHeight(STAND_H)
    P.pos.y += 0.3
    P.prev.y += 0.3
  }
  P.aiming = !blocked && (Input.mouse.has(2) || pad.aim) && !P.held
  const wantSprint = !blocked && (down('sprint') || pad.sprint) && fw > 0 && !P.crouch && !P.aiming && s.stamina > 3 && !P.held
  P.sprint = wantSprint
  P.breath = !blocked && P.aiming && down('sprint')
  let speed = P.crouch ? 2.0 : P.sprint ? 6.6 : 3.9
  if (P.aiming) speed *= 0.65
  if (P.held) speed *= 0.7
  speed *= d.speed * P.speedMul
  const weightRatio = Carry.ratio
  if (weightRatio > 1) speed *= Math.max(0.4, 1.6 - weightRatio * 0.6)
  if (!swimming && weather.exposure > 0.05 && len > 0) {
    const sin = Math.sin(P.yaw), cos = Math.cos(P.yaw)
    speed *= windPace(-sin * fw + cos * st, -cos * fw - sin * st)
  }
  return { fw, st, speed, blocked, pad }
}
