import { mat } from '../../materials'
import { bx, std } from '../primitives'
import type { FurnitureMeshContext } from './context'
export function buildLockerbank(ctx: FurnitureMeshContext) {
  const { g, dark } = ctx

  // шкафчики: 3 секции, как в раздевалке
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.62
    g.add(bx(mat('green'), 0.58, 1.9, 0.5, x, 0.95, 0))
    g.add(bx(dark, 0.02, 1.7, 0.02, x + 0.27, 0.95, 0.26))
    g.add(bx(std('#caa030', { e: '#caa030', ei: 0.5 }), 0.12, 0.04, 0.02, x, 1.05, 0.26))
  }
}
