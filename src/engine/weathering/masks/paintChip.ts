import { smooth } from '../math'
import type { WearProfile } from '../types'
export const paintChipMask: WearProfile = {
  color: [88, 91, 83],
  alpha: ({ u, v, grain, coarse }) => {
    let a = 0
    const centre = 0.5 + 0.12 * Math.sin(v * 24) + 0.1 * Math.sin(v * 61)
    a = (1 - smooth(0.05, 0.3, Math.abs(u - centre))) * (grain > 0.42 && coarse > 0.23 ? 0.82 : 0)

    return a
  },
}
