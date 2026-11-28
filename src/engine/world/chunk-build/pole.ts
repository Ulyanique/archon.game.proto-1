import { boxGeo } from '../../materials'
import { _m } from '../streaming-resources'
import type { StaticBuildContext } from './context'
export function buildPole(ctx: StaticBuildContext) {
  const { s, lx, lz, push } = ctx

  const a = boxGeo(0.5, 9.5, 0.5)
  _m.makeTranslation(lx, s.y + 4.75, lz)
  a.applyMatrix4(_m)
  push('metal', a)

  const b2 = boxGeo(4.2, 0.2, 0.25)
  _m.makeTranslation(lx, s.y + 8.6, lz)
  b2.applyMatrix4(_m)
  push('metal', b2)
}
