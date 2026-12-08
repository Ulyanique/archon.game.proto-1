import * as THREE from 'three'
import { _m, _p, _q, _s } from '../streaming-resources'
import type { StaticBuildContext } from './context'
export function buildGable(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx

  const shape = new THREE.Shape()
  shape.moveTo(-s.w / 2, 0)
  shape.lineTo(s.w / 2, 0)
  shape.lineTo(0, s.h)
  shape.closePath()

  const gg = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false })

  _m.compose(_p.set(lx, s.y, lz), _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ry ?? 0), _s)

  gg.applyMatrix4(_m)
  push(s.mat, gg)
}
