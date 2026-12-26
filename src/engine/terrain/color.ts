import { REGION_START, SEA_LEVEL, coastX, riverDistance, riverWidth } from '../geography/region'
import { hubRelief } from '../hub-layout'
import { landTint } from '../lands/surface'
import { fbm, smooth } from '../noise'
import { radAt } from './radiation'
import { siteAt } from './sites'

export function groundColor(x: number, z: number, h: number, slope: number, out: [number, number, number]) {
  const n = fbm(x * 0.03, z * 0.03, 2)
  const moss = smooth(0.1, 0.45, fbm(x * 0.007 + 3, z * 0.007 - 4, 3))
  const rad = radAt(x, z)
  let r = 0.46 + n * 0.08,
    g = 0.47 + n * 0.08,
    b = 0.45 + n * 0.07
  r += (0.38 - r) * moss * 0.8 - 0.0
  g += (0.52 - g) * moss * 0.6
  b += (0.34 - b) * moss * 0.7
  const hh = smooth(15, 55, h)
  r += (0.3 - r) * hh * 0.5
  g += (0.3 - g) * hh * 0.5
  b += (0.32 - b) * hh * 0.5
  const sl = smooth(0.35, 0.8, slope)
  r += (0.32 - r) * sl * 0.7
  g += (0.3 - g) * sl * 0.7
  b += (0.28 - b) * sl * 0.7
  r += (0.55 - r) * rad * 0.7
  g += (0.78 - g) * rad * 0.7
  b += (0.22 - b) * rad * 0.7
  const s = siteAt(x, z)
  if (s) {
    const d = Math.hypot(x - s.x, z - s.z)
    const t = 1 - smooth(s.r - 5, s.r + 45, d)
    r += (0.5 - r) * t * 0.5
    g += (0.46 - g) * t * 0.5
    b += (0.42 - b) * t * 0.5
  }
  if (s?.type === 'hub') {
    const green = Math.min(0.65, hubRelief(x, z) * 2 + (Math.abs(x) > 8 && Math.abs(z) > 24 ? 0.2 : 0.06))
    r += (0.31 - r) * green
    g += (0.41 - g) * green
    b += (0.22 - b) * green
  }
  // Exposed hillsides pick up broad, warped sediment bands. This is color-only:
  // collision, navigation and the authoritative terrain height stay untouched.
  const exposure = Math.max(smooth(16, 44, h), smooth(0.2, 0.62, slope) * 0.72)
  const layerWarp = fbm(x * 0.0025 + 17, z * 0.0025 - 9, 3) * 13
  const layer = Math.sin((h + layerWarp) * 0.34) * exposure
  r += layer * 0.06
  g += layer * 0.04
  b += layer * 0.022
  if (x > REGION_START) {
    const bank = 1 - smooth(riverWidth(x) + 5, riverWidth(x) + 40, riverDistance(x, z))
    const beach = 1 - smooth(0, 70, Math.abs(x - coastX(z)))
    const rock = smooth(0.3, 0.9, slope)
    const strata = Math.sin(h * 0.42 + fbm(x * 0.002, z * 0.002, 2) * 1.4) * rock * 0.06
    const wet = h < SEA_LEVEL + 0.5 ? 1 : bank * 0.45
    const t = smooth(REGION_START, 2700, x)
    r += (0.56 - rock * 0.19 + strata - wet * 0.2 + beach * 0.12 - r) * t
    g += (0.44 - rock * 0.12 + strata * 0.7 - wet * 0.14 + beach * 0.13 - g) * t
    b += (0.3 + rock * 0.01 - wet * 0.06 + beach * 0.15 - b) * t
  }
  out[0] = r
  out[1] = g
  out[2] = b
  landTint(x, z, out)
  for (let axis = 0; axis < 3; axis++) out[axis] *= 1.15
}
