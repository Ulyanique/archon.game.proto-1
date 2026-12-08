import { smooth } from '../math'
import type { WearProfile } from '../types'
export const shoeMask: WearProfile = {
  color: [99, 87, 63],
  alpha: ({ u, v, grain }) => {
    let a = 0
    const d = ((u - 0.5) / 0.5) ** 2 + ((v - 0.5) / 0.48) ** 2
    a = (1 - smooth(0.15, 1, d)) * 0.29
    a *= 0.3 + 0.7 * (grain > 0.52 ? 1 : 0) * (0.5 + 0.5 * Math.sin(v * 150 + u * 12) ** 2)

    return a
  },
}
