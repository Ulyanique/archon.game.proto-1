import { bx } from '../../primitives'
import type { WeaponModelContext } from './context'
export function buildMelee(ctx: WeaponModelContext) {
  const { w, add, skin, muzzle, steel, wood } = ctx

  if (w.id === 'fists') {
    add(bx(skin, 0.095, 0.095, 0.14, 0.02, -0.02, -0.03))
    add(bx(skin, 0.095, 0.095, 0.14, -0.3, -0.05, 0.04))
    muzzle.position.set(0, 0, -0.12)
  } else {
    add(bx(steel, 0.032, 0.032, 0.62, 0, 0, -0.28)) // стержень
    add(bx(steel, 0.032, 0.11, 0.032, 0, -0.05, -0.56)) // загнутый конец
    add(bx(wood, 0.05, 0.14, 0.05, 0, -0.02, 0.05)) // рукоять
    muzzle.position.set(0, 0, -0.6)
  }
}
