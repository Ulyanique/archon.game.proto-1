/**
 * Реестр объёмных пещер (решение владельца: рядом с карстовой штольней; геометрия — процедурно и авторскими областями).
 *
 * Поле пещеры: отрицательные значения — воздух внутри пещеры, положительные — порода.
 * Процедурные пещеры: не больше одной на блок CAVE_BLOCK метров, только в подземной полосе,
 * вне зоны карстовой штольни (`aboveMine`). Авторские области из студии накладываются поверх
 * и могут стоять где угодно: за них отвечает автор.
 *
 * Модуль чистый: без Three.js, физики и мира. В мир он не подключён.
 */
import { hash2 } from '../noise'
import { aboveMine } from '../subsurface/layout'
import { sampleSdf, surfaceNetsChunked, type SdfGrid, type SurfaceMesh } from './surface-nets'
import { entrancesSdf, type Entrance } from './entrances'

export const CAVE_BLOCK = 96
export const CAVE_BAND = { top: -10, bottom: -60 } as const
/** Запас вокруг footprint штольни, где процедурных пещер не будет. */
export const CAVE_MINE_PAD = 20
const BLOB_SMOOTH = 1.5
const BIG = 1000

export interface AuthoredCave {
  id: string
  /** Область, где поле авторской пещеры действует. */
  min: readonly [number, number, number]
  max: readonly [number, number, number]
  /** SDF пустоты: отрицательно внутри пещеры. Сетка покрывает область. */
  field: SdfGrid
}

export interface CaveWorld {
  seed: number
  authored: readonly AuthoredCave[]
  /** Входы (провалы и трубки в скалах), уже выбранные для этой области. */
  entrances?: readonly Entrance[]
}

export interface CaveBlob {
  x: number
  y: number
  z: number
  r: number
}

/** Процедурная пещера блока (bx, bz) или null. Детерминирована по seed. */
export function proceduralCave(seed: number, bx: number, bz: number): CaveBlob[] | null {
  if (hash2(bx, bz, seed) >= 0.35) return null
  const cx = bx * CAVE_BLOCK + CAVE_BLOCK * (0.25 + 0.5 * hash2(bx, bz, seed + 1))
  const cz = bz * CAVE_BLOCK + CAVE_BLOCK * (0.25 + 0.5 * hash2(bx, bz, seed + 2))
  const cy = CAVE_BAND.bottom + 12 + (CAVE_BAND.top - CAVE_BAND.bottom - 24) * hash2(bx, bz, seed + 3)
  const count = 3 + Math.floor(hash2(bx, bz, seed + 4) * 3)
  const blobs: CaveBlob[] = []
  for (let i = 0; i < count; i++) {
    const a = hash2(bx, bz, seed + 10 + i) * Math.PI * 2
    const d = 2 + hash2(bx, bz, seed + 20 + i) * 6
    blobs.push({
      x: cx + Math.cos(a) * d,
      y: cy + (hash2(bx, bz, seed + 30 + i) - 0.5) * 3,
      z: cz + Math.sin(a) * d,
      r: 2.5 + hash2(bx, bz, seed + 40 + i) * 2,
    })
  }
  return blobs
}

/** Гладкое объединение: блобы сливаются в одну полость, без острых стыков. */
function smin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

/** Поле пустоты процедурной пещеры в точке (без авторских областей). +Infinity — пустоты нет. */
export function proceduralCaveSdf(seed: number, x: number, y: number, z: number): number {
  if (y > CAVE_BAND.top || y < CAVE_BAND.bottom) return Infinity
  if (aboveMine(x, z, CAVE_MINE_PAD)) return Infinity
  const bx = Math.floor(x / CAVE_BLOCK), bz = Math.floor(z / CAVE_BLOCK)
  const blobs = proceduralCave(seed, bx, bz)
  if (!blobs) return Infinity
  let d = Infinity
  for (const b of blobs) {
    const s = Math.hypot(x - b.x, y - b.y, z - b.z) - b.r
    d = d === Infinity ? s : smin(d, s, BLOB_SMOOTH)
  }
  return d
}

/** Поле пустоты мира: процедурные пещеры, а в авторских областях — минимум с полем автора. */
export function caveSdfAt(world: CaveWorld, x: number, y: number, z: number): number {
  let d = proceduralCaveSdf(world.seed, x, y, z)
  if (world.entrances && world.entrances.length > 0) d = Math.min(d, entrancesSdf(world.entrances, x, y, z))
  for (const cave of world.authored) {
    if (x < cave.min[0] || x > cave.max[0] || y < cave.min[1] || y > cave.max[1] || z < cave.min[2] || z > cave.max[2]) continue
    const s = sampleSdf(cave.field, x, y, z)
    d = Math.min(d, s)
  }
  return d
}

/**
 * Поле породы в прямоугольной сетке: поле породы = −поле пустоты.
 * Значения ограничены ±BIG, чтобы бесконечность не давала NaN при интерполяции.
 * Стоит 130–300 мс на чанк 64 м: вызывать на главном потоке нельзя, это делает воркер.
 */
export function caveRockValues(world: CaveWorld, min: readonly [number, number, number], cell: number, dims: readonly [number, number, number]): Float32Array {
  const [nx, ny, nz] = dims
  const values = new Float32Array(nx * ny * nz)
  for (let z = 0; z < nz; z++)
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const d = caveSdfAt(world, min[0] + x * cell, min[1] + y * cell, min[2] + z * cell)
        values[x + nx * (y + ny * z)] = Math.max(-BIG, Math.min(BIG, -d))
      }
  return values
}

/** Поверхность породы вокруг пещер в кубической области (для тестов и прямого вызова). */
export function caveRockMesh(world: CaveWorld, min: readonly [number, number, number], cell: number, n: number, chunkCells: number): SurfaceMesh {
  const values = caveRockValues(world, min, cell, [n, n, n])
  return surfaceNetsChunked({ nx: n, ny: n, nz: n, cell, origin: min, values }, chunkCells)
}
