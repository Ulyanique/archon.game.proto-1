import { G } from '../../../game/store'
import { X } from '../../ctx'
import { Input } from '../input'
import { currentWeapon } from '../weapons'

import { uiBlocked } from './gates'

export function lookUpdate(dt: number) {
  const s = G()
  const P = X.player
  if (uiBlocked() || P.dead) {
    Input.dx = Input.dy = 0
    return
  }
  const w = currentWeapon()
  const aimMul = P.aiming ? s.settings.sensAim / Math.max(1, w.zoom * 0.6) : 1
  const base = 0.0022 * s.settings.sens * aimMul
  let dx = Input.dx,
    dy = Input.dy
  if (s.settings.accel) {
    const sp = Math.hypot(dx, dy)
    const f = 1 + Math.min(1.5, sp * 0.02)
    dx *= f
    dy *= f
  }
  P.yaw -= dx * base
  P.pitch -= dy * base * (s.settings.invertY ? -1 : 1)
  P.yaw -= Input.pad.lx * 2.6 * dt * s.settings.sens * aimMul
  P.pitch -= Input.pad.ly * 2.0 * dt * s.settings.sens * aimMul * (s.settings.invertY ? -1 : 1)
  Input.dx = Input.dy = 0
  P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch))
}
