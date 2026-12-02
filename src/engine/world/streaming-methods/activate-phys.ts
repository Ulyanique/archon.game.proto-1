import * as THREE from 'three'
import { RAPIER, type Owner } from '../../physics'
import { roadsNear } from '../../roads/network'
import { surfaceForMaterial } from '../../surfaces'
import { Chunk } from '../chunk'
import type { World } from '../streaming'

export const COLLIDER_ACTIVATION_SOFT_BUDGET_MS = 2

/** Advance collider construction by at most `colliderBudget` actual colliders.
 * The chunk remains unavailable to physics queries until every terrain, road, mine
 * and static-prop collider is active. Emergency callers use the unbounded default;
 * ordinary streaming spends a bounded batch per update turn.
 */
export function WorldActivatePhys(this: World, c: Chunk, colliderBudget = Infinity, timeBudgetMs = Infinity): boolean {
  // Never let an incomplete resumable road build look like an empty, ready road set.
  if (!c.roadGeometryReady) return false
  const P = this.phys,
    progress = c.physBuild,
    started = Number.isFinite(timeBudgetMs) ? performance.now() : 0
  let spent = 0
  // Elapsed time is a soft between-collider yield point; Rapier calls themselves
  // are non-preemptible and may exceed it. Always finish only after all owners exist.
  const exhausted = () =>
    spent >= colliderBudget || (spent > 0 && Number.isFinite(timeBudgetMs) && performance.now() - started >= timeBudgetMs)
  const add = (collider: Chunk['cols'][number]) => {
    c.cols.push(collider)
    spent++
  }

  if (!progress.terrain) {
    // Smooth contact normals across welded terrain edges, especially near roads.
    // This is contact-mesh processing, not a chassis stabilizer.
    const roadTerrain = roadsNear(c.cx * 64 + 32, c.cz * 64 + 32).length > 0
    add(
      P.staticTrimesh(
        c.verts!,
        c.idx!,
        { kind: 'terrain' } satisfies Owner,
        roadTerrain ? RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES : undefined,
      ),
    )
    progress.terrain = true
    if (exhausted()) return false
  }

  while (progress.road < c.roadGeometry.length) {
    const d = c.roadGeometry[progress.road++]
    if (!d.solid) continue
    add(
      P.staticTrimesh(
        d.vertices,
        d.indices,
        { kind: 'static', surface: d.material === 'shoulder' ? 'dust' : 'concrete' },
        RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
      ),
    )
    if (exhausted()) return false
  }

  while (progress.mine < c.mineGeometry.length) {
    const d = c.mineGeometry[progress.mine++]
    if (!d.solid) continue
    add(
      P.staticTrimesh(d.vertices, d.indices, {
        kind: 'static',
        part: 'mine',
        surface: ['limestone', 'cutrock', 'floor', 'ore'].includes(d.material) ? 'dust' : 'metal',
      }),
    )
    if (exhausted()) return false
  }

  const so: Owner = { kind: 'static' }
  while (progress.spec < c.specs.length) {
    const s = c.specs[progress.spec++]
    let collider: Chunk['cols'][number] | undefined
    if (s.k === 'box' && s.solid)
      collider = P.staticBox(
        s.x,
        s.y,
        s.z,
        s.sx / 2,
        s.sy / 2,
        s.sz / 2,
        s.ry || 0,
        { kind: 'static', surface: surfaceForMaterial(s.mat) },
        s.tilt ?? (s.rx || s.rz ? new THREE.Quaternion().setFromEuler(new THREE.Euler(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0, 'YXZ')) : undefined),
      )
    else if (s.k === 'paving')
      collider = P.staticBox(s.x, s.y + 0.0275, s.z, s.sx / 2, 0.0275, s.sz / 2, s.ry ?? 0, { kind: 'static', surface: 'concrete' })
    else if (s.k === 'gable') collider = P.staticBox(s.x, s.y + s.h / 2, s.z, s.w / 2, s.h / 2, 0.08, s.ry ?? 0, so)
    else if (s.k === 'rock') collider = P.staticBall(s.x, s.y + s.r * s.sq * 0.1, s.z, Math.max(0.5, s.r * 0.78 * Math.max(0.7, s.sq)), so)
    else if (s.k === 'pole') collider = P.staticBox(s.x, s.y + 4.75, s.z, 0.25, 4.75, 0.25, 0, so)
    else if (s.k === 'turretpad') collider = P.staticBox(s.x, s.y + 0.6, s.z, 0.7, 0.6, 0.7, 0, so)
    if (collider) {
      add(collider)
      if (exhausted()) return false
    }
  }

  c.phys = true
  this.onActivate(c)
  return true
}
