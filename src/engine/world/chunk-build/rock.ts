import * as THREE from 'three'
import { _e, _m, _p, _q, _s2 } from '../streaming-resources'
import type { StaticBuildContext } from './context'
export function buildRock(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx

  const gg = new THREE.IcosahedronGeometry(1, 1)

  const p = gg.attributes.position as THREE.BufferAttribute

  for (let i = 0; i < p.count; i++) {
    const f = 0.8 + 0.35 * Math.sin(p.getX(i) * 3 + s.seed * 9) * Math.cos(p.getZ(i) * 2.6 + s.seed * 5)
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f)
  }

  _e.set(0, s.seed * 6.28, 0)
  _q.setFromEuler(_e)
  _m.compose(_p.set(lx, s.y, lz), _q, _s2.set(s.r, s.r * s.sq, s.r))
  gg.applyMatrix4(_m)
  gg.deleteAttribute('uv')
  gg.computeVertexNormals()

  const uvs = new Float32Array(gg.attributes.position.count * 2)

  for (let i = 0; i < gg.attributes.position.count; i++) {
    uvs[i * 2] = gg.attributes.position.getX(i) / 3
    uvs[i * 2 + 1] = gg.attributes.position.getZ(i) / 3
  }

  gg.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  push('rock', gg)
}
