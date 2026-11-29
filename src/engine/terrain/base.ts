import { regionalHeight } from '../geography/region'
import { fbm, ridged, smooth } from '../noise'

export function baseTerrain(x: number, z: number): number {
  if (x >= 2700) return regionalHeight(x, z, 0)
  const hills = fbm(x * 0.0016 + 11, z * 0.0016 - 7, 4)
  const mount = smooth(0.12, 0.5, fbm(x * 0.0006 - 3, z * 0.0006 + 9, 2))
  const rid = ridged(x * 0.003, z * 0.003, 3)
  let h = hills * 15 + mount * (rid * 52 - 12) + fbm(x * 0.025, z * 0.025, 2) * 1.1
  h *= smooth(80, 320, Math.hypot(x, z))
  return regionalHeight(x, z, h)
}
