import { mineSectionAt } from '../subsurface/layout'
import { heightAt } from '../terrain/height'
import * as THREE from 'three'
import { X } from '../ctx'
import type { Engine } from '../engine'
export function EngineIsIndoor(this: Engine): boolean {
  const P = X.player
  if (mineSectionAt(P.pos.x, P.pos.y, P.pos.z) && heightAt(P.pos.x, P.pos.z) > P.pos.y + 4) return true
  const hit = X.phys.raycast(P.pos, new THREE.Vector3(0, 1, 0), 12, P.body, (c) => {
    const o = X.phys.owners.get(c.handle)
    return !!o && o.kind === 'static'
  })
  return !!hit && hit.dist < 6
}
