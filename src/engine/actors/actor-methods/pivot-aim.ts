import * as THREE from 'three'
import type { Actor } from '../actor'
export function ActorPivotAim(this: Actor, tp: THREE.Vector3): void {
  if (this.model.pivot) {
    const dy = tp.y - (this.pos.y + 1.1),
      dh = Math.hypot(tp.x - this.pos.x, tp.z - this.pos.z)
    this.model.pivot.rotation.x = -Math.atan2(dy, dh)
  }
}
