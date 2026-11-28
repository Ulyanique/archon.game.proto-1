import { boxGeo } from '../../materials'
import { _m } from '../streaming-resources'
import type { StaticBuildContext } from './context'
export function buildTurretpad(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx
  const gg = boxGeo(1.4, 1.2, 1.4)
  _m.makeTranslation(lx, s.y + 0.6, lz)
  gg.applyMatrix4(_m)
  push('dark', gg)
}
