import { chunkSpecs, type Spec } from '../sites'
import { heightAt } from '../terrain'
import { BODY_H, CLEAR, NAV_CELL } from './config'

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

// Включая соседние чанки: повёрнутые стены могут пересекать границу.
export function rasterizeObstacles(blocked: Uint8Array, cx: number, cz: number, x0: number, z0: number) {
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
}
