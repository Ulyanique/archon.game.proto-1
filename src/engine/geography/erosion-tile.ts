/**
 * Вычисление поправки одного участка эрозии. Чистая функция: её вызывают кэш (erosion-field.ts)
 * и фоновый воркер (следующий шаг). Воркер не получает функцию высоты, поэтому natural-рельеф берётся
 * из общего модуля `naturalHeightAt`.
 *
 * Вход проверяется: участок не больше MAX_TILE_CELLS клеток по стороне, шаг клетки и параметры конечны.
 * Иначе бросается ошибка, а не возвращается мусор (воркер должен отвечать ошибкой, а не зависать).
 */
import { naturalHeightAt } from '../terrain/natural'
import { erodeHeightfield, type ErosionOptions } from './erosion'
import { tileCenter, type TileGrid } from './erosion-blend'

export const MAX_TILE_CELLS = 256

export interface ErosionTileSpec {
  i: number
  j: number
  grid: TileGrid
  /** Размер клетки поправки, м. */
  cell: number
  erosion: Partial<ErosionOptions>
}

export interface ErosionTileResult {
  /** Левый нижний угол области участка, м. */
  x0: number
  z0: number
  /** Сторона в клетках. */
  n: number
  cell: number
  /** Поправка (эродированная − natural), n×n, по строкам. */
  delta: Float32Array
}

function tileSeed(i: number, j: number): number {
  return ((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0) | 0
}

/** Проверка входа. Бросает Error с понятным текстом. */
export function validateErosionTile(spec: ErosionTileSpec): void {
  const finite = (v: number) => Number.isFinite(v)
  if (!Number.isInteger(spec.i) || !Number.isInteger(spec.j)) throw new Error('erosion-tile: индексы участка — целые')
  if (!finite(spec.grid.step) || spec.grid.step <= 0) throw new Error('erosion-tile: шаг сетки участков > 0')
  if (!finite(spec.grid.originX) || !finite(spec.grid.originZ)) throw new Error('erosion-tile: начало сетки конечно')
  if (!finite(spec.cell) || spec.cell <= 0) throw new Error('erosion-tile: шаг клетки > 0')
  const n = Math.round((2 * spec.grid.step) / spec.cell)
  if (n < 4) throw new Error('erosion-tile: участок меньше 4 клеток')
  if (n > MAX_TILE_CELLS) throw new Error(`erosion-tile: участок ${n} клеток больше лимита ${MAX_TILE_CELLS}`)
}

/** Считает поправку участка. Детерминирована по (i, j, grid, cell, erosion). */
export function computeErosionTile(spec: ErosionTileSpec): ErosionTileResult {
  validateErosionTile(spec)
  const { grid, cell, erosion } = spec
  const [cx, cz] = tileCenter(spec.i, spec.j, grid)
  const x0 = cx - grid.step, z0 = cz - grid.step
  const n = Math.round((2 * grid.step) / cell)
  const src = new Float32Array(n * n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) src[y * n + x] = naturalHeightAt(x0 + x * cell, z0 + y * cell)
  const out = erodeHeightfield(src, n, { ...erosion, seed: tileSeed(spec.i, spec.j) }).heights
  const delta = new Float32Array(n * n)
  for (let q = 0; q < delta.length; q++) delta[q] = out[q] - src[q]
  return { x0, z0, n, cell, delta }
}
