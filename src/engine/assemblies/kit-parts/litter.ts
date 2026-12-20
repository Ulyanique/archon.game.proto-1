import { mulberry } from '../../noise'
import { linen, metal } from '../resources'
import type { KitMeshContext } from './context'
export function buildLitter(ctx: KitMeshContext) {
  const { variant, p } = ctx

  const r = mulberry(99 + variant)

  for (let i = 0; i < 12; i++) {
    const x = (r() - 0.5) * 1.6,
      z = (r() - 0.5) * 1.2
    if (i % 3) p.box('paper-scrap', linen, [0.08 + r() * 0.14, 0.005, 0.12], [x, 0.012 + r() * 0.016, z], [r() * 0.1, r() * 6, 0])
    else p.cylinder('discarded-can', metal, 0.04, 0.1, [x, 0.045, z], [Math.PI / 2, r() * 6, 0.2])
  }
}
