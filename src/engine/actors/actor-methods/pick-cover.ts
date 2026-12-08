import * as THREE from 'three'
import type { Actor } from '../actor'
export function ActorPickCover(this: Actor, from: THREE.Vector3): void {
  this.runtime.coverFrom.copy(from)
  this.coverScan = 0
  this.coverBest = null
  this.coverBestD = 1e9
  this.coverT = 0
  this.coverPos = null
}
