import { hash2 } from '../../noise'
import { smooth } from '../math'
import type { WearProfile } from '../types'
export const rustMask: WearProfile = {
  color: [125, 67, 35],
  alpha: ({ u, v, grain, variant }) => {
    let a = 0
    // Вода начинается сверху, распадается на струйки и затухает к низу.
    for (let j = 0; j < 4; j++) {
      const cx = 0.24 + hash2(j, variant, 6) * 0.52 + 0.015 * Math.sin(v * 18 + j),
        w = 0.012 + hash2(j, 0, 99) * 0.035
      const length = 0.3 + hash2(j, variant, 5) * 0.7,
        down = 1 - v
      a += Math.exp(-(((u - cx) / w) ** 2)) * (1 - smooth(length * 0.45, length, down)) * (0.22 + grain * 0.22)
    }

    return a
  },
}
