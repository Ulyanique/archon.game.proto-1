import * as THREE from 'three'
import { _m, _p, _q, _s } from '../streaming-resources'
import type { StaticBuildContext } from './context'
export function buildWire(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx

  const gg = new THREE.BoxGeometry(s.len, 0.05, 0.05)

  const dir = new THREE.Vector3(s.dx, s.dy, s.dz).normalize()
  _q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir)

  _m.compose(_p.set(lx, s.y, lz), _q, _s)
  gg.applyMatrix4(_m)
  push('dark', gg)
}
