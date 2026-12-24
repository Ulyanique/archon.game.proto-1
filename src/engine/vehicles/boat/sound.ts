import * as THREE from 'three'
import { worldPaused } from '../../../game/session'
import { G } from '../../../game/store'
import { X } from '../../ctx'
import type { EngineSound } from '../../audio/vehicle-engine'
import { waterSurfaceAt } from '../../water/column'
import { BOAT } from './config'
import type { currentBoat } from './runtime'

/** Outboard feedback follows command + propeller immersion, NOT hull speed.
 * These are authored firing-rate targets, not an RPM/ventilation simulation.
 */
export function boatEngineSound(b: ReturnType<typeof currentBoat>): EngineSound | null {
  const s = G()
  if (!b?.occupied || b.suspended || !b.physics.wet || X.player.dead || s.screen !== 'game' || worldPaused(s) || s.gameOver) return null
  const head = b.local(0, 0.65, -2.56),
    water = waterSurfaceAt(head.x, head.z)
  if (water && water.level > head.y) return null
  const command = b.moored ? 0 : Math.min(1, Math.abs(b.physics.signals.throttle)),
    load = b.moored ? 0 : Math.min(1, Math.abs(b.physics.signals.thrust) / BOAT.thrust),
    position = b.model.motor.localToWorld(new THREE.Vector3(0, 0.65, -0.16))
  return {
    profile: 'outboard',
    frequency: 30 + command * (b.physics.signals.propellerWet ? 65 : 95),
    gain: 0.022 + load * 0.03 + command * 0.008,
    position,
  }
}
