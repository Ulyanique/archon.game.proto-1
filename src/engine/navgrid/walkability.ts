import { roadFloor } from '../roads/earthworks'
import { heightAt } from '../terrain'
import { chunkAt } from './chunks'
import { NAV_CELL, STEP_UP } from './config'

const navigationHeight = (x: number, z: number) => roadFloor(x, z) ?? heightAt(x, z)

export const cellOf = (v: number) => Math.floor(v / NAV_CELL)

export const cellCenter = (c: number) => (c + 0.5) * NAV_CELL

/** Проходима ли точка мира (по сетке на заданном этаже: 0 — земля/первый этаж) */
export function isWalkable(x: number, z: number, level = 0): boolean {
  const cx = cellOf(x),
    cz = cellOf(z)
  const ch = chunkAt(Math.floor(cx / 44), Math.floor(cz / 44))
  const i = ((cx % 44) + 44) % 44,
    j = ((cz % 44) + 44) % 44
  if (level <= 0) return ch.blocked[j * 44 + i] === 0
  const layer = ch.levels?.[level - 1]
  return !!layer && layer[j * 44 + i] === 0
}

export function stepOk(ax: number, az: number, bx: number, bz: number, level = 0): boolean {
  if (level > 0) return true
  const dy = navigationHeight(bx, bz) - navigationHeight(ax, az)
  return dy <= STEP_UP && dy >= -1.4
}

/** Ближайшая свободная клетка рядом (для выхода из «застрял в геометрии») */
export function nearestFree(cx: number, cz: number, maxR = 6, level = 0): [number, number] | null {
  if (isWalkable(cellCenter(cx), cellCenter(cz), level)) return [cx, cz]
  for (let r = 1; r <= maxR; r++) {
    for (let dj = -r; dj <= r; dj++)
      for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue
        const x = cx + di,
          z = cz + dj
        if (isWalkable(cellCenter(x), cellCenter(z), level)) return [x, z]
      }
  }
  return null
}

/** Прямая видимость по навигационной сетке на заданном этаже (без учёта динамики) */
export function navLineClear(x0: number, z0: number, x1: number, z1: number, level = 0): boolean {
  const d = Math.hypot(x1 - x0, z1 - z0)
  const n = Math.ceil(d / (NAV_CELL * 0.5))
  for (let i = 1; i <= n; i++) {
    const t = i / n
    if (!isWalkable(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, level)) return false
  }
  return true
}
