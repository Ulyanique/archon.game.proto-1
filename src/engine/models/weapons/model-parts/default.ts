import { bx } from '../../primitives'
import type { WeaponModelContext } from './context'
export function buildDefault(ctx: WeaponModelContext) {
  const { add, body, w, steel, dark, wood, muzzle } = ctx

  add(bx(body, 0.06, 0.09, w.len, 0, 0, -w.len / 2 + 0.1))

  add(bx(steel, 0.03, 0.03, w.len * 0.5, 0, 0.038, -w.len * 0.62))

  add(bx(dark, 0.05, 0.12, 0.07, 0, -0.1, 0.05))
  // рукоять
  add(bx(wood, 0.06, 0.1, 0.25, 0, -0.02, 0.28))
  // приклад
  add(bx(dark, 0.035, 0.09, 0.08, 0, -0.1, -w.len * 0.42))
  // магазин
  add(bx(dark, 0.012, 0.016, 0.012, 0, 0.06, -w.len * 0.92))
  // мушка
  muzzle.position.set(0, 0.02, -w.len)
}
