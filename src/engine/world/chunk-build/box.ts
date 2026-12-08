import { boxGeo } from '../../materials'
import { _e, _m, _p, _q, _s } from '../streaming-resources'
import type { StaticBuildContext } from './context'
export function buildBox(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx

  if (s.hidden) return

  const gg = boxGeo(s.sx, s.sy, s.sz, s.tile ?? 4)

  if (s.tilt) _q.copy(s.tilt)
  else _q.setFromEuler(_e.set(s.rx ?? 0, s.ry ?? 0, s.rz ?? 0, 'YXZ'))

  _m.compose(_p.set(lx, s.y, lz), _q, _s)
  gg.applyMatrix4(_m)
  push(s.mat, gg)
}
