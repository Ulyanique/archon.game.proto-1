import * as THREE from 'three'
import type { Prop } from '../ctx'

export function impulseProp(pr: Prop, dir: THREE.Vector3, momentum: number, point: THREE.Vector3) {
  const m = Math.min(momentum, pr.mass * 18)
  pr.body.applyImpulseAtPoint({ x: dir.x * m, y: dir.y * m, z: dir.z * m }, { x: point.x, y: point.y, z: point.z }, true)
  pr.moved = true
}
