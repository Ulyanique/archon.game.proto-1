import { bx } from '../../primitives'
import type { WeaponModelContext } from './context'
export function buildShotgun(ctx: WeaponModelContext) {
  const { add, body, steel, wood, dark, muzzle } = ctx

  add(bx(body, 0.062, 0.08, 0.6, 0, 0.01, -0.2))
  // ствольная коробка
  add(bx(steel, 0.044, 0.044, 0.5, 0, -0.045, -0.33))
  // магазин-трубка
  add(bx(wood, 0.058, 0.062, 0.23, 0, -0.043, -0.6))
  // цевьё
  add(bx(wood, 0.06, 0.11, 0.26, 0, -0.05, 0.18))
  // приклад
  add(bx(dark, 0.012, 0.016, 0.012, 0, 0.052, -0.48))
  // мушка
  muzzle.position.set(0, 0.01, -0.64)
}
