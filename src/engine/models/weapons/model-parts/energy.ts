import { bx, std } from '../../primitives'
import type { WeaponModelContext } from './context'
export function buildEnergy(ctx: WeaponModelContext) {
  const { add, body, dark, steel, muzzle } = ctx

  add(bx(body, 0.09, 0.11, 0.34, 0, 0, -0.08))

  add(bx(std('#4aff8a', { e: '#4aff8a', ei: 2 }), 0.045, 0.045, 0.2, 0, 0.068, -0.08))

  add(bx(dark, 0.05, 0.12, 0.06, 0, -0.1, 0.05))

  add(bx(steel, 0.12, 0.038, 0.038, 0, 0.005, -0.28))

  add(bx(std('#4aff8a', { e: '#4aff8a', ei: 1.6 }), 0.032, 0.032, 0.03, 0, 0.005, -0.31))

  muzzle.position.set(0, 0.005, -0.33)
}
