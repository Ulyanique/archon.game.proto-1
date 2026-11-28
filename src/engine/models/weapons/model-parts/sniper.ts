import { bx, std } from '../../primitives'
import type { WeaponModelContext } from './context'
export function buildSniper(ctx: WeaponModelContext) {
  const { add, body, steel, dark, wood, muzzle } = ctx

  add(bx(body, 0.06, 0.09, 0.88, 0, 0, -0.26))
  // ложа
  add(bx(steel, 0.032, 0.032, 0.46, 0, 0.035, -0.5))
  // ствол
  add(bx(dark, 0.05, 0.055, 0.3, 0, 0.1, -0.16))
  // прицел
  add(bx(std('#7fa6a0', { r: 0.15, m: 0.3 }), 0.038, 0.038, 0.02, 0, 0.1, -0.31))
  // линза
  add(bx(dark, 0.045, 0.028, 0.05, 0, 0.1, 0.0))

  add(bx(wood, 0.06, 0.13, 0.28, 0, -0.045, 0.24))
  // приклад
  add(bx(steel, 0.018, 0.09, 0.018, 0.022, -0.1, -0.18))
  // сошки
  muzzle.position.set(0, 0.035, -0.74)
}
