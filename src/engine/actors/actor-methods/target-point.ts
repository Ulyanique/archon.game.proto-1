import * as THREE from 'three'
import { X } from '../../ctx'
import type { Actor } from '../actor'
import { _b } from '../actor-resources'
export function ActorTargetPoint(this: Actor): THREE.Vector3 {
  const P = X.player
  return _b.set(P.pos.x, P.pos.y + (P.crouch ? 0.25 : 0.6), P.pos.z)
}
