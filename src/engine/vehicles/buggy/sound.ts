import { worldPaused } from '../../../game/session'
import type { EngineSound } from '../../audio/vehicle-engine'
import { waterAt } from '../../water/column'
import { X } from '../../ctx'
import { G } from '../../../game/store'
import type { Buggy } from './instance'

/** Occupancy is the prototype's ignition rule; no fuel, starter or actual RPM model.
 * CVT-like pitch follows actual commanded drive force and forward/reverse speed,
 * not camera look or a fresh keyboard read during rendering.
 */
export function buggyEngineSound(b: Buggy | null): EngineSound | null {
  const s = G()
  if (!b?.occupied || b.dormant || b.suspended || X.player.dead || s.screen !== 'game' || worldPaused(s) || s.gameOver) return null
  const water = waterAt(b.current.x, b.current.z)
  if (water && water.level > b.current.y + 0.3) return null
  const velocity = b.physics.body.linvel(),
    forward = b.local(0, 0, 1).sub(b.current),
    speed = Math.abs(velocity.x * forward.x + velocity.y * forward.y + velocity.z * forward.z),
    load = b.physics.signals.drive,
    position = b.model.group.position.clone().set(0, 0.02, -1).applyQuaternion(b.model.group.quaternion).add(b.model.group.position)
  return { frequency: Math.min(130, 28 + load * 54 + speed * 1.8), gain: 0.025 + load * 0.035, position }
}
