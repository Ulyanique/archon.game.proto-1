import { chunkSpecs, type Spec } from '../sites'
import { CHUNK, heightAt } from '../terrain'
import { BODY_H, CLEAR, MAX_CACHE, NAV_CELL } from './config'

export interface NavChunk {
  blocked: Uint8Array
  built: number
}

export const cache = new Map<string, NavChunk>()

export let builds = 0

export const navStats = () => ({ chunks: cache.size, builds })

export const chunkKey = (cx: number, cz: number) => cx + ',' + cz

/** Прямоугольное препятствие в мировых координатах */
export function boxBlocks(s: Spec, cx: number, cz: number): boolean {
  const gy = heightAt(cx, cz)
  const bottom = s.y - (s.sy ?? 0) / 2
  const top = s.y + (s.sy ?? 0) / 2
  if (top < gy + 0.35) return false // низкий порог/плита — переступаем
  if (bottom > gy + BODY_H) return false // висит над головой — проходим под ним
  const hx = Math.abs(s.sx ?? 0) / 2 + CLEAR
  const hz = Math.abs(s.sz ?? 0) / 2 + CLEAR
  const ry = s.ry ?? 0,
    dx = cx - s.x,
    dz = cz - s.z
  const c = Math.cos(ry),
    sn = Math.sin(ry)
  return Math.abs(dx * c - dz * sn) <= hx && Math.abs(dx * sn + dz * c) <= hz
}

export function build(cx: number, cz: number): NavChunk {
  const blocked = new Uint8Array(44 * 44)
  const x0 = cx * CHUNK,
    z0 = cz * CHUNK
  const heights = new Float32Array(45 * 45)
  for (let j = 0; j <= 44; j++) for (let i = 0; i <= 44; i++) heights[j * 45 + i] = heightAt(x0 + i * NAV_CELL, z0 + j * NAV_CELL)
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
      if (dh / NAV_CELL > 1.6) blocked[j * 44 + i] = 1
    }
  // статические препятствия чанка
  let specs: Spec[] = []
  try {
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) specs.push(...chunkSpecs(x, z))
  } catch {
    specs = []
  }
  for (const s of specs) {
    if (s.k !== 'box' && s.k !== 'pole' && s.k !== 'turretpad') continue
    if (s.k === 'box' && s.solid === false) continue
    const half = s.k === 'pole' ? 0.25 : s.k === 'turretpad' ? 0.7 : 0
    const rect: Spec = s.k === 'box' ? s : { ...s, sx: half * 2, sy: 9, sz: half * 2, ry: 0, y: s.y + 4.5 }
    const hx = Math.abs(rect.sx ?? 0) / 2 + CLEAR,
      hz = Math.abs(rect.sz ?? 0) / 2 + CLEAR
    const ca = Math.abs(Math.cos(rect.ry ?? 0)),
      sa = Math.abs(Math.sin(rect.ry ?? 0)),
      ex = hx * ca + hz * sa,
      ez = hx * sa + hz * ca
    const i0 = Math.max(0, Math.floor((rect.x - ex - x0) / NAV_CELL)),
      i1 = Math.min(43, Math.ceil((rect.x + ex - x0) / NAV_CELL))
    const j0 = Math.max(0, Math.floor((rect.z - ez - z0) / NAV_CELL)),
      j1 = Math.min(43, Math.ceil((rect.z + ez - z0) / NAV_CELL))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const wx = x0 + (i + 0.5) * NAV_CELL,
          wz = z0 + (j + 0.5) * NAV_CELL
        if (boxBlocks(rect, wx, wz)) blocked[j * 44 + i] = 1
      }
  }
  builds++
  const nc: NavChunk = { blocked, built: Date.now() }
  cache.set(chunkKey(cx, cz), nc)
  if (cache.size > MAX_CACHE) {
    let oldest: string | null = null
    let t = Infinity
    for (const [k, v] of cache)
      if (v.built < t) {
        t = v.built
        oldest = k
      }
    if (oldest) cache.delete(oldest)
  }
  return nc
}

export function chunkAt(cx: number, cz: number): NavChunk {
  return cache.get(chunkKey(cx, cz)) ?? build(cx, cz)
}

/** Сбросить кеш (новая игра, смена качества мира) */
export function navReset() {
  cache.clear()
}
