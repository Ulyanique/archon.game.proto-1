import * as THREE from 'three'
import { X } from '../ctx'
import { RAPIER } from '../physics'
import { STAND_H } from '../player/body'

const capsule = new RAPIER.Capsule(STAND_H, 0.35)
const upright = { x: 0, y: 0, z: 0, w: 1 }

/** Boarding/egress is still an instantaneous interaction, not a climbing animation.
 * Require a full standing-width corridor between supported standing poses, rather than just
 * a free endpoint beyond a wall. Ignore ONLY this vehicle, the seated player and
 * sensors; other vehicles, props, doors and terrain remain solid.
 * The vehicle itself is ignored because its seats/rails are crossed by the
 * abstract dismount. We do not search around obstacles or lift above them.
 */
export function vehicleEgressClear(body: RAPIER.RigidBody, seat: THREE.Vector3, target: THREE.Vector3) {
  const start = seat.clone(),
    delta = target.clone().sub(start)
  if (!X.world.physicsCoverageReady(start.x, start.z, 0.4, delta.x, delta.z)) return false
  const flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
  if (X.phys.world.intersectionWithShape(target, upright, capsule, flags, undefined, X.player.col, body)) return false
  // stopAtPenetration=true is deliberate: an obstructed start must not let the
  // cast escape through a wall and report a clear destination.
  return !X.phys.world.castShape(start, upright, delta, capsule, 0, 1, true, flags, undefined, X.player.col, body)
}
