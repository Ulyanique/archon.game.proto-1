import * as THREE from 'three'
import { X } from '../../ctx'
import { findNavPath, isWalkable, navLevelAt } from '../../navgrid'
import type { Actor } from '../actor'
export function ActorScanCover(this: Actor): void {
  if (this.coverScan >= 18) return
  const i = this.coverScan++
  const a = (i / 6) * Math.PI * 2,
    r = 4 + (i % 3) * 3
  const px = this.pos.x + Math.sin(a) * r,
    pz = this.pos.z + Math.cos(a) * r
  const lvl = navLevelAt(this.pos.x, this.pos.z, this.pos.y)
  if (!isWalkable(px, pz, lvl)) return
  const p = new THREE.Vector3(px, this.pos.y + 1.1, pz)
  if (X.phys.los(p, this.runtime.coverFrom)) return
  const path = findNavPath(this.pos.x, this.pos.z, px, pz, 9000, this.pos.y, this.pos.y)
  if (!path) return
  const d = r + path.length * 0.6
  if (d < this.coverBestD) {
    this.coverBestD = d
    this.coverBest = p.setY(this.pos.y)
  }
  if (this.coverScan >= 18 && this.coverBest) this.coverPos = this.coverBest.clone()
}
