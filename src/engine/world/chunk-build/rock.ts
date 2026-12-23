import * as THREE from 'three'
import { _e, _m, _p, _q, _s2 } from '../streaming-resources'
import type { StaticBuildContext } from './context'

/** Broad, slightly warped sediment beds give scattered stones a layered silhouette. */
export function rockBedOffset(x: number, y: number, z: number, seed: number): number {
  const warp = 0.2 * Math.sin(x * 1.4 + seed * 5) + 0.18 * Math.cos(z * 1.7 - seed * 3)
  return Math.sin((y + warp) * 7.2 + seed * 1.7) * 0.04
}

export function buildRock(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx

  const gg = new THREE.IcosahedronGeometry(1, 2)

  const p = gg.attributes.position as THREE.BufferAttribute

  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const macro = 0.28 * Math.sin(x * 3.1 + s.seed * 9) * Math.cos(z * 2.6 + s.seed * 5)
    const micro = 0.09 * Math.sin(y * 7.3 + x * 5.2 + s.seed * 13) * Math.cos(z * 6.4 - s.seed * 7)
    const beds = rockBedOffset(x, y, z, s.seed)
    const f = 0.8 + macro + micro + beds
    p.setXYZ(i, x * f, y * f * (y < 0 ? 0.85 : 1), z * f)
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
