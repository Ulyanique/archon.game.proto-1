import * as THREE from 'three'
import { RAPIER, type Owner } from '../../physics'
import { roadsNear } from '../../roads/network'
import { surfaceForMaterial } from '../../surfaces'
import { Chunk } from '../chunk'
import type { World } from '../streaming'
export function WorldActivatePhys(this: World, c: Chunk): void {
  const P = this.phys
  const o: Owner = { kind: 'terrain' }
  // Smooth contact normals across welded triangle edges, not a chassis stabilizer.
  // Without this, tyre side volumes can snag on a coplanar triangle's internal edge.
  // Mines/structures below retain their existing collider settings.
  // The spatial bucket includes the road's neighbouring chunk/shoulder margin.
  // Do not pay for welded-edge preprocessing on unrelated distant terrain.
  const roadTerrain = roadsNear(c.cx * 64 + 32, c.cz * 64 + 32).length > 0
  c.cols.push(P.staticTrimesh(c.verts!, c.idx!, o, roadTerrain ? RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES : undefined))
  for (const d of c.roadGeometry)
    if (d.solid)
      c.cols.push(
        P.staticTrimesh(
          d.vertices,
          d.indices,
          { kind: 'static', surface: d.material === 'shoulder' ? 'dust' : 'concrete' },
          RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
        ),
      )
  for (const d of c.mineGeometry)
    if (d.solid)
      c.cols.push(
        P.staticTrimesh(d.vertices, d.indices, {
          kind: 'static',
          part: 'mine',
          surface: ['limestone', 'cutrock', 'floor', 'ore'].includes(d.material) ? 'dust' : 'metal',
        }),
      )
  const so: Owner = { kind: 'static' }
  for (const s of c.specs) {
    if (s.k === 'box' && s.solid)
      c.cols.push(
        P.staticBox(
          s.x,
          s.y,
          s.z,
          s.sx / 2,
          s.sy / 2,
          s.sz / 2,
          s.ry || 0,
          { kind: 'static', surface: surfaceForMaterial(s.mat) },
          s.tilt ??
            (s.rx || s.rz ? new THREE.Quaternion().setFromEuler(new THREE.Euler(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0, 'YXZ')) : undefined),
        ),
      )
    else if (s.k === 'paving')
      c.cols.push(P.staticBox(s.x, s.y + 0.0275, s.z, s.sx / 2, 0.0275, s.sz / 2, s.ry ?? 0, { kind: 'static', surface: 'concrete' }))
    else if (s.k === 'gable') c.cols.push(P.staticBox(s.x, s.y + s.h / 2, s.z, s.w / 2, s.h / 2, 0.08, s.ry ?? 0, so))
    else if (s.k === 'rock')
      c.cols.push(P.staticBall(s.x, s.y + s.r * s.sq * 0.1, s.z, Math.max(0.5, s.r * 0.78 * Math.max(0.7, s.sq)), so))
    else if (s.k === 'pole') c.cols.push(P.staticBox(s.x, s.y + 4.75, s.z, 0.25, 4.75, 0.25, 0, so))
    else if (s.k === 'turretpad') c.cols.push(P.staticBox(s.x, s.y + 0.6, s.z, 0.7, 0.6, 0.7, 0, so))
  }
  c.phys = true
  this.onActivate(c)
}
