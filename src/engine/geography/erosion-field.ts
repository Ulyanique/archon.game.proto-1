/**
 * Кэш поправок эрозии по участкам с синхронным поиском высоты.
 *
 * Участки — квадраты 2·step со центрами на сетке шага step (см. erosion-blend.ts). Поправка участка —
 * эрозия natural-рельефа на его области (erodeHeightfield). Итог в точке — взвешенная сумма поправок
 * четырёх участков, которые её покрывают (веса-«шапочки», сумма 1).
 *
 * Правило отката: поправка применяется только если все четыре участка готовы. Иначе возвращается
 * natural-высота. Так не смешиваются готовые и неготовые участки. Переход в момент готовности
 * четвёртого участка даёт скачок; это известно и закрывается плавным появлением на следующем шаге.
 *
 * Вычисление здесь синхронное. Фоновый воркер подключается на следующем шаге, интерфейс не меняется.
 */
import { erodeHeightfield, type ErosionOptions } from './erosion'
import { tilesAt, tileCenter, type TileGrid } from './erosion-blend'

export interface ErosionFieldOptions {
  grid: TileGrid
  /** Размер клетки поправки, м. Участок содержит (2·step / cell) клеток по стороне. */
  cell: number
  /** Натуральная высота (без эрозии). */
  naturalAt: (x: number, z: number) => number
  /** Параметры эрозии участка; seed получает хэш координат участка. */
  erosion: Partial<ErosionOptions>
}

function tileSeed(i: number, j: number): number {
  return ((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0) | 0
}

export class ErosionField {
  private readonly tiles = new Map<string, { n: number; delta: Float32Array; x0: number; z0: number }>()
  private readonly key = (i: number, j: number) => `${i},${j}`

  constructor(private readonly opts: ErosionFieldOptions) {}

  /** Готов ли участок (i, j). */
  isReady(i: number, j: number): boolean {
    return this.tiles.has(this.key(i, j))
  }

  /** Считает поправку участка (синхронно) и кладёт в кэш. Повторный вызов ничего не меняет. */
  computeTile(i: number, j: number): void {
    const k = this.key(i, j)
    if (this.tiles.has(k)) return
    const { grid, cell, naturalAt, erosion } = this.opts
    const [cx, cz] = tileCenter(i, j, grid)
    const x0 = cx - grid.step, z0 = cz - grid.step
    const n = Math.round((2 * grid.step) / cell)
    const src = new Float32Array(n * n)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) src[y * n + x] = naturalAt(x0 + x * cell, z0 + y * cell)
    const out = erodeHeightfield(src, n, { ...erosion, seed: tileSeed(i, j) }).heights
    const delta = new Float32Array(n * n)
    for (let q = 0; q < delta.length; q++) delta[q] = out[q] - src[q]
    this.tiles.set(k, { n, delta, x0, z0 })
  }

  /** Поправка в точке, или null, если не все участки вокруг точки готовы. */
  deltaAt(x: number, z: number): number | null {
    const ts = tilesAt(x, z, this.opts.grid)
    let sum = 0
    for (const t of ts) {
      const tile = this.tiles.get(this.key(t.i, t.j))
      if (!tile) return null
      sum += t.w * this.sampleTile(tile, x, z)
    }
    return sum
  }

  /** Высота с эрозией, если участки готовы; иначе natural. */
  heightAt(x: number, z: number): number {
    const natural = this.opts.naturalAt(x, z)
    const d = this.deltaAt(x, z)
    return d === null ? natural : natural + d
  }

  private sampleTile(tile: { n: number; delta: Float32Array; x0: number; z0: number }, x: number, z: number): number {
    const { cell } = this.opts
    const u = (x - tile.x0) / cell, v = (z - tile.z0) / cell
    const ix = Math.min(tile.n - 2, Math.max(0, Math.floor(u)))
    const iz = Math.min(tile.n - 2, Math.max(0, Math.floor(v)))
    const fx = Math.min(1, Math.max(0, u - ix)), fz = Math.min(1, Math.max(0, v - iz))
    const q = iz * tile.n + ix
    const d = tile.delta
    return (
      d[q] * (1 - fx) * (1 - fz) + d[q + 1] * fx * (1 - fz) + d[q + tile.n] * (1 - fx) * fz + d[q + tile.n + 1] * fx * fz
    )
  }
}
