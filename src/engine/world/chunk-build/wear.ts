import * as THREE from 'three'
import { wearMaterial } from '../../weathering'
import { _e, _m, _p, _q, _s } from '../streaming-resources'
import type { StaticBuildContext } from './context'
export function buildWear(ctx: StaticBuildContext) {
  const { s, lx, lz, furnMats, push } = ctx

  const gg = new THREE.PlaneGeometry(s.w, s.h),
    fm = wearMaterial(s.kind, s.variant ?? 0)

  _q.setFromEuler(_e.set(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0, 'YXZ'))

  _m.compose(_p.set(lx, s.y, lz), _q, _s)
  gg.applyMatrix4(_m)

  furnMats.set(fm.uuid, fm)
  push('furn:' + fm.uuid, gg)
}
