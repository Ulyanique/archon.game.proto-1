import { hash2 } from '../noise'
import { tileFbm } from './lattice'

export const PARQUET_SIZE = 1024
/** Сторона карты в метрах: плашка выходит 7 × 35 см, как в старых домах. */
export const PARQUET_TILE = 2.8
/** Плашек на сторону карты и длина плашки в её ширинах. */
const UNITS = 40, LONG = 5
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Ёлочка: где на плашке находится точка. `along` и `across` — доли её длины и ширины. */
export function parquetCell(u: number, v: number) {
  const wrap = (n: number) => ((n % UNITS) + UNITS) % UNITS, i = Math.floor(u), j = Math.floor(v), k = (((i - j) % (LONG * 2)) + LONG * 2) % (LONG * 2)
  if (k < LONG) return { id: hash2(wrap(i - k), wrap(j), 41), along: (k + u - i) / LONG, across: v - j, flat: true }
  const step = LONG * 2 - 1 - k
  return { id: hash2(wrap(i), wrap(j - step), 97), along: (step + v - j) / LONG, across: u - i, flat: false }
}
/** Дубовый паркет: каждая плашка своего тона, волокна вдоль неё, лак стёрт там, где ходят. */
export function parquetPixels(size = PARQUET_SIZE) {
  const color = new Uint8Array(size * size * 4), surface = new Uint8Array(size * size * 4)
  // Шум считается вдвое грубее карты: глаз этого не видит, а загрузка быстрее вчетверо.
  const half = size >> 1, fibre = tileFbm(half, 12, 311, 4, 0.6), rings = tileFbm(half, 5, 327, 4, 0.5), worn = tileFbm(half, 3, 343, 4, 0.55), grit = tileFbm(half, 60, 359, 2, 0.7)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const { id, along, across, flat } = parquetCell((x / size) * UNITS, (y / size) * UNITS), i = y * size + x, coarse = (y >> 1) * half + (x >> 1), shift = Math.floor(id * 9973) % size
    // Волокна: шум, сжатый поперёк плашки и сдвинутый у каждой по-своему.
    const px = flat ? x : y, py = flat ? y : x, at = (((py * 7 + shift) % size) >> 1) * half + (((px + shift) % size) >> 1)
    const thread = fibre[at]!, wave = rings[(((py * 3 + shift) % size) >> 1) * half + (((px + shift * 3) % size) >> 1)]!, line = 1 - Math.abs(((wave * 7) % 1) * 2 - 1)
    const edge = Math.min(across, 1 - across), end = Math.min(along, 1 - along) * LONG, seam = smooth(0.075, 0.02, Math.min(edge, end)), bevel = smooth(0.16, 0.05, Math.min(edge, end))
    const wear = smooth(0.46, 0.68, worn[coarse]!), tone = 0.8 + id * 0.36 + (thread - 0.5) * 0.42 - smooth(0.7, 1, line) * 0.12 - seam * 0.62 - bevel * 0.06
    const pale = wear * 0.22, dirt = (grit[coarse]! - 0.5) * 0.06
    const base = [134 + id * 12, 102 + id * 8, 74 - id * 4]
    for (let c = 0; c < 3; c++) color[i * 4 + c] = Math.max(0, Math.min(255, base[c]! * (tone + dirt) * (1 - pale) + [128, 112, 90][c]! * pale))
    color[i * 4 + 3] = 255
    // R — высота, G — шероховатость: одна карта на два канала материала.
    surface[i * 4] = Math.max(0, Math.min(255, 150 + (thread - 0.5) * 40 + (id - 0.5) * 22 - seam * 120 - bevel * 24))
    surface[i * 4 + 1] = Math.max(0, Math.min(255, 104 + wear * 82 + (thread - 0.5) * 40 + seam * 70))
    surface[i * 4 + 2] = 0; surface[i * 4 + 3] = 255
  }
  return { size, color, surface }
}
