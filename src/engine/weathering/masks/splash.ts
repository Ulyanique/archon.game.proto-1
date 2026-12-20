import { smooth } from '../math'
import type { WearProfile } from '../types'
export const splashMask: WearProfile = {
  color: [83, 73, 49],
  alpha: ({ u, v, grain, coarse }) => {
    let a = 0
    const top = 0.45 + 0.15 * Math.sin(u * 24) + 0.13 * coarse
    a = (1 - smooth(0.06, top, v)) * (0.25 + grain * 0.22)
    if (v > top * 0.8 && grain > 0.95) a += 0.18 * (1 - v)

    return a
  },
}
