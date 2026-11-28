import { bx } from '../../primitives'
import type { WeaponModelContext } from './context'
export function buildThrow(ctx: WeaponModelContext) {
  const { add, body, dark, muzzle } = ctx
  add(bx(body, 0.08, 0.11, 0.08, 0, 0, 0))
  add(bx(dark, 0.03, 0.03, 0.05, 0, 0.06, 0))
  muzzle.position.set(0, 0, -0.1)
}
