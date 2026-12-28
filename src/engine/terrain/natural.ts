import { hubRelief } from '../hub-layout'
import { landRelief } from '../lands/relief'
import { smooth } from '../noise'
import { baseTerrain } from './base'
import { siteAt } from './sites'

/** Край ячейки участка не ближе 125 м от его середины: к этому расстоянию ландшафт набирает полную силу. */
const LAND_CLEAR = 122

export function naturalHeightAt(x: number, z: number): number {
  let h = baseTerrain(x, z)
  const s = siteAt(x, z)
  if (!s) return landRelief(x, z, h)
  const d = Math.hypot(x - s.x, z - s.z)
  // Постройки стоят на прежней высоте: столы и дюны расступаются вокруг них.
  h = landRelief(x, z, h, 1 - smooth(s.r + 12, LAND_CLEAR, d))
  const t = 1 - smooth(s.r, s.r + 55, d)
  if (t > 0) h = h + (s.y0 - h) * t
  if (s.type === 'hub') h += hubRelief(x, z)
  return h
}
