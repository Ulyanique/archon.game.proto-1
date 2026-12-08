import { smooth } from '../math'
import type { WearProfile } from '../types'
export const repairMask: WearProfile = {
  color: [178, 176, 155],
  alpha: ({ u, v, grain, coarse }) => {
    let a = 0
    const xx = Math.abs((u - 0.5) * 2),
      yy = Math.abs((v - 0.5) * 2)
    const irregular = 0.82 + 0.06 * Math.sin(v * 47) + 0.04 * Math.sin(u * 35) + coarse * 0.06
    a = (1 - smooth(irregular - 0.04, irregular, Math.max(xx, yy))) * (0.88 + grain * 0.1)

    return a
  },
}
