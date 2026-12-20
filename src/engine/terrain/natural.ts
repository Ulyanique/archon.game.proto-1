import { hubRelief } from '../hub-layout'
import { smooth } from '../noise'
import { baseTerrain } from './base'
import { siteAt } from './sites'

export function naturalHeightAt(x: number, z: number): number {
  let h = baseTerrain(x, z)
  const s = siteAt(x, z)
  if (s) {
    const d = Math.hypot(x - s.x, z - s.z)
    const t = 1 - smooth(s.r, s.r + 55, d)
    if (t > 0) h = h + (s.y0 - h) * t
  }
  if (s?.type === 'hub') h += hubRelief(x, z)
  return h
}
