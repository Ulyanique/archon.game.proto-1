import { smooth } from '../math'
import type { WearProfile } from '../types'
export const dustMask: WearProfile = {
  color: [155, 139, 103],
  alpha: ({ u, v, grain }) => {
    let a = 0
    const d = ((u - 0.5) / 0.5) ** 2 + ((v - 0.5) / 0.48) ** 2
    a = (1 - smooth(0.15, 1, d)) * 0.2
    a *= 0.65 + grain * 0.35

    return a
  },
}
