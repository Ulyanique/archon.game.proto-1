import { G } from '../../../game/store'
import { X } from '../../ctx'
import { RAPIER } from '../../physics'
import { STAND_H } from '../body'

export function canStand(): boolean {
  const P = X.player
  const hit = X.phys.world.intersectionWithShape(
    { x: P.pos.x, y: P.pos.y + 0.3, z: P.pos.z },
    { x: 0, y: 0, z: 0, w: 1 },
    new RAPIER.Capsule(STAND_H - 0.05, 0.33),
    undefined,
    undefined,
    undefined,
    P.body,
  )
  return !hit
}

export const uiBlocked = () => {
  const s = G()
  return !!(s.menu || s.dialogue || s.terminal || s.shop || s.jobsOpen || s.homeUi || s.paused || s.gameOver || !s.locked)
}
