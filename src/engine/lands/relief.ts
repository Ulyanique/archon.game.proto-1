import { FORMS } from './forms'
import { landReach, landWeights } from './map'
import { LANDS } from './types'

/**
 * Рельеф ландшафта поверх прежней высоты. У границы провинций высоты смешиваются по весам,
 * поэтому стол переходит в дюны осыпью, а не стеной. `keep` — где строения держат старую землю.
 */
export function landRelief(x: number, z: number, base: number, keep = 0) {
  if (keep >= 1 || landReach(x, z) <= 0) return base
  const weights = landWeights(x, z)
  let h = 0
  for (const land of LANDS) {
    const weight = weights[land]
    if (weight > 0) h += weight * (FORMS[land]?.(x, z, base) ?? base)
  }
  return h + (base - h) * keep
}
