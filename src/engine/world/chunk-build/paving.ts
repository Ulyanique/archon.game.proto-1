import { pavingGeometry, pavingMaterial } from '../../paving'
import { _e, _m, _p, _q, _s } from '../streaming-resources'
import type { StaticBuildContext } from './context'
export function buildPaving(ctx: StaticBuildContext) {
  const { s, lx, lz, furnMats, push } = ctx

  const fm = pavingMaterial(),
    gg = pavingGeometry(s.sx, s.sz, s.seed, s.edgeWear ?? 1)

  _q.setFromEuler(_e.set(0, s.ry ?? 0, 0))
  _m.compose(_p.set(lx, s.y, lz), _q, _s)
  gg.applyMatrix4(_m)

  furnMats.set(fm.uuid, fm)
  push('furn:' + fm.uuid, gg)
}
