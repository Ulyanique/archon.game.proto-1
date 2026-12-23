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
  const uvs = new Float32Array(p.count * 2)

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

  // Cylindrical UVs keep bedding horizontal. Split each triangle's seam locally
  // so interpolation never smears an entire texture across the longitude wrap.
  const tau = Math.PI * 2
  for (let i = 0; i < p.count; i += 3) {
    const u = [0, 1, 2].map((j) => {
      const x = p.getX(i + j), z = p.getZ(i + j)
      return Math.atan2(z, x) / tau + 0.5
    })
    if (Math.max(...u) - Math.min(...u) > 0.5)
      for (let j = 0; j < u.length; j++) if (u[j] < 0.5) u[j] += 1
    // Longitude collapses at the poles; borrow the neighboring arc midpoint
    // instead of letting a single vertex stretch that whole triangle.
    for (let j = 0; j < 3; j++) {
      const x = p.getX(i + j), z = p.getZ(i + j)
      if (Math.hypot(x, z) < 0.32) u[j] = (u[(j + 1) % 3] + u[(j + 2) % 3]) * 0.5
    }
    for (let j = 0; j < 3; j++) {
      uvs[(i + j) * 2] = u[j]
      uvs[(i + j) * 2 + 1] = (p.getY(i + j) + 1) * 0.1
    }
  }

  _e.set(0, s.seed * 6.28, 0)
  _q.setFromEuler(_e)
  _m.compose(_p.set(lx, s.y, lz), _q, _s2.set(s.r, s.r * s.sq, s.r))
  gg.applyMatrix4(_m)
  gg.deleteAttribute('uv')
  gg.computeVertexNormals()
  gg.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  push('rock', gg)
}
