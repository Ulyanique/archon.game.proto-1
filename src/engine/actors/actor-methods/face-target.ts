import * as THREE from 'three'
import type { Actor } from '../actor'
export function ActorFaceTarget(this: Actor, p: THREE.Vector3, dt: number, rate = 8): void {
  this.turnTo(Math.atan2(p.x - this.pos.x, p.z - this.pos.z), dt, rate)
}
