import { waterAt } from '../water/column'
import { heightAt } from '../terrain'
import { roadFloor } from '../roads/earthworks'
const navigationHeight = (x:number,z:number) => roadFloor(x,z) ?? heightAt(x,z)
import { NAV_CELL } from './config'

export function rasterizeTerrain(blocked: Uint8Array, x0: number, z0: number) {
  const heights = new Float32Array(45 * 45)
  for (let j = 0; j <= 44; j++) for (let i = 0; i <= 44; i++) heights[j * 45 + i] = navigationHeight(x0 + i * NAV_CELL, z0 + j * NAV_CELL)
  // рельеф: слишком крутые склоны непроходимы
  for (let j = 0; j < 44; j++)
    for (let i = 0; i < 44; i++) {
      const h = heights[j * 45 + i]
      const dh = Math.max(
        Math.abs(heights[j * 45 + i + 1] - h),
        Math.abs(heights[(j + 1) * 45 + i] - h),
        Math.abs(heights[j * 45 + i + 2] - h),
        Math.abs(heights[(j + 2) * 45 + i] - h),
      )
      if (dh / NAV_CELL > 1.6 || (waterAt(x0+i*NAV_CELL,z0+j*NAV_CELL)?.depth??0)>.8) blocked[j * 44 + i] = 1
    }
}
