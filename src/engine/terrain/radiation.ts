import { fbm, smooth } from '../noise'
import { siteAt } from './sites'

export function radAt(x: number, z: number): number {
  const d = Math.hypot(x, z)
  const s = siteAt(x, z)
  let r = smooth(0.42, 0.68, fbm(x * 0.0011 + 50, z * 0.0011 + 20, 2)) * smooth(260, 520, d)
  if (s && Math.hypot(x - s.x, z - s.z) < s.r + 40) r *= 0.1
  return r
}
