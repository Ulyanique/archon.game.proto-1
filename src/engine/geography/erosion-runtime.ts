/**
 * Рантайм эрозии: кэш участков, пул воркеров и очередь запросов с приоритетом.
 * Чанк готов, когда готовы все его участки (erosion-schedule.ts). Пока чанк не готов, его не строят.
 * Дальний рельеф ждёт все участки круга радиусом FAR_EDGE; его участки стоят в очереди за участками чанков.
 *
 * По умолчанию выключен: подмена не задана, мир идёт по natural-рельефу. Включение — явный вызов `enable`.
 * Фабрика воркера подставляется снаружи (в мире — erosion-worker-factory, в тестах — фейк).
 */
import { setBaseHeightOverride } from '../terrain/base-override'
import { setChunkGate, setFarGate } from '../world/chunk-gate'
import { naturalHeightAt } from '../terrain/natural'
import { ErosionField } from './erosion-field'
import { ErosionWorkerClient, type ErosionWorkerLike } from './erosion-worker-client'
import { chunkErosionReady, tilesForChunk, type TileIndex } from './erosion-schedule'
import { tileCenter, type TileGrid } from './erosion-blend'
import type { ErosionOptions } from './erosion'

export interface ErosionRuntimeOptions {
  grid: TileGrid
  /** Клетка поправки, м. */
  cell: number
  erosion: Partial<ErosionOptions>
  /** Размер чанка, м (CHUNK в конфигурации мира). */
  chunkSize: number
  /** Число воркеров в пуле. По умолчанию 1. */
  workers?: number
  createWorker: () => ErosionWorkerLike
}

interface Queued {
  key: string
  tile: TileIndex
  prio: number
}

/** Запросов в работе на один воркер: больше — очередь не даёт приоритету работать. */
const IN_FLIGHT_PER_WORKER = 2

export class ErosionRuntime {
  private readonly field: ErosionField
  private readonly clients: ErosionWorkerClient[]
  private readonly queue: Queued[] = []
  private readonly inFlight = new Set<string>()
  private readonly failed = new Map<string, string>()
  private readonly queued = new Set<string>()
  private rr = 0
  private enabled = false

  constructor(private readonly opts: ErosionRuntimeOptions) {
    this.field = new ErosionField({ grid: opts.grid, cell: opts.cell, erosion: opts.erosion })
    const n = Math.max(1, opts.workers ?? 1)
    this.clients = Array.from({ length: n }, () => new ErosionWorkerClient(opts.createWorker))
  }

  /** Ставит подмену базовой высоты: natural + поправка там, где участки готовы. */
  enable(): void {
    this.enabled = true
    setBaseHeightOverride((x, z) => {
      const d = this.field.deltaAt(x, z)
      return d === null ? null : naturalHeightAt(x, z) + d
    })
  }

  /** Снимает подмену: мир снова на natural-рельефе. Кэш не очищается. */
  disable(): void {
    this.enabled = false
    setBaseHeightOverride(null)
  }

  isEnabled(): boolean {
    return this.enabled
  }

  /**
   * Готов ли чанк. Если нет — ставит недостающие участки в очередь с приоритетом 0 и возвращает false.
   * Участок с ошибкой не запрашивается повторно: причина лежит в `failures()`.
   */
  ensureChunk(cx: number, cz: number): boolean {
    const { grid, chunkSize } = this.opts
    let ready = true
    for (const t of tilesForChunk(cx, cz, chunkSize, grid)) {
      if (this.field.isReady(t.i, t.j)) continue
      ready = false
      this.request(t, 0)
    }
    return ready
  }

  /**
   * Готов ли круг радиусом `radius` вокруг (x, z). Недостающие участки ставятся в очередь;
   * приоритет — расстояние до центра круга, чтобы ближние участки шли первыми.
   */
  ensureDisc(x: number, z: number, radius: number): boolean {
    const { grid } = this.opts
    let ready = true
    for (const { tile, dist } of discTiles(x, z, radius, grid)) {
      if (this.field.isReady(tile.i, tile.j)) continue
      ready = false
      this.request(tile, 1 + Math.floor(dist / grid.step))
    }
    return ready
  }

  /** Готов ли чанк без запроса. */
  isChunkReady(cx: number, cz: number): boolean {
    return chunkErosionReady(cx, cz, this.opts.chunkSize, this.opts.grid, (i, j) => this.field.isReady(i, j))
  }

  /** Участки с ошибками: ключ «i,j» → текст. */
  failures(): ReadonlyMap<string, string> {
    return this.failed
  }

  /** Участков в очереди и в работе — для проверки нагрузки. */
  load(): { queued: number; inFlight: number } {
    return { queued: this.queue.length, inFlight: this.inFlight.size }
  }

  dispose(): void {
    this.disable()
    for (const c of this.clients) c.dispose()
    this.queue.length = 0
    this.queued.clear()
    this.inFlight.clear()
  }

  private request(tile: TileIndex, prio: number): void {
    const key = `${tile.i},${tile.j}`
    if (this.field.isReady(tile.i, tile.j) || this.inFlight.has(key) || this.failed.has(key)) return
    const at = this.queued.has(key) ? this.queue.findIndex((q) => q.key === key) : -1
    if (at >= 0) {
      if (this.queue[at]!.prio <= prio) return
      this.queue.splice(at, 1)
    }
    this.queued.add(key)
    // Вставка по приоритету (меньше — раньше), при равенстве — в конец.
    let lo = 0, hi = this.queue.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.queue[mid]!.prio <= prio) lo = mid + 1
      else hi = mid
    }
    this.queue.splice(lo, 0, { key, tile, prio })
    this.pump()
  }

  private pump(): void {
    const limit = this.clients.length * IN_FLIGHT_PER_WORKER
    while (this.inFlight.size < limit && this.queue.length > 0) {
      const { key, tile } = this.queue.shift()!
      this.queued.delete(key)
      this.inFlight.add(key)
      const client = this.clients[this.rr++ % this.clients.length]!
      const { grid } = this.opts
      const { promise } = client.request({ i: tile.i, j: tile.j, grid, cell: this.opts.cell, erosion: this.opts.erosion })
      promise.then(
        (result) => {
          this.inFlight.delete(key)
          this.field.insertTile(result, tile.i, tile.j)
          this.pump()
        },
        (error: unknown) => {
          this.inFlight.delete(key)
          this.failed.set(key, error instanceof Error ? error.message : String(error))
          this.pump()
        },
      )
    }
  }
}

/** Участки, влияющие на круг: центр участка в пределах radius + 2·step от центра круга. Расстояние — для приоритета. */
export function discTiles(x: number, z: number, radius: number, grid: TileGrid): { tile: TileIndex; dist: number }[] {
  const reach = radius + 2 * grid.step
  const i0 = Math.floor((x - reach - grid.originX) / grid.step), i1 = Math.ceil((x + reach - grid.originX) / grid.step)
  const j0 = Math.floor((z - reach - grid.originZ) / grid.step), j1 = Math.ceil((z + reach - grid.originZ) / grid.step)
  const out: { tile: TileIndex; dist: number }[] = []
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++) {
      const [tx, tz] = tileCenter(i, j, grid)
      const dist = Math.hypot(tx - x, tz - z)
      if (dist <= reach) out.push({ tile: { i, j }, dist })
    }
  return out
}

/** Флаг эрозии: `?erosion=1` в адресе или `archon.erosion` = '1' в хранилище. По умолчанию выключен. */
export const EROSION_FLAG = 'erosion'
export const EROSION_STORAGE_KEY = 'archon.erosion'

export function erosionEnabled(search: string, stored: string | null): boolean {
  return new URLSearchParams(search).get(EROSION_FLAG) === '1' || stored === '1'
}

let active: ErosionRuntime | null = null

/**
 * Запускает эрозию для мира: runtime, подмена высоты, шлюз чанков и шлюз дальнего рельефа.
 * Без флага ничего не делает. Повторный вызов сначала останавливает прежний runtime.
 */
export function startErosionIfEnabled(
  search: string,
  stored: string | null,
  opts: Omit<ErosionRuntimeOptions, 'erosion' | 'grid' | 'cell'>,
  farRadius: number,
): ErosionRuntime | null {
  stopErosion()
  if (!erosionEnabled(search, stored)) return null
  const rt = new ErosionRuntime({
    ...opts,
    grid: { step: 128, originX: 0, originZ: 0 },
    cell: 4,
    erosion: { droplets: 20000, seed: 7 },
  })
  rt.enable()
  setChunkGate((cx, cz) => rt.ensureChunk(cx, cz))
  setFarGate((x, z) => rt.ensureDisc(x, z, farRadius))
  active = rt
  return rt
}

/** Останавливает эрозию: шлюзы сняты, подмена высоты снята, воркеры остановлены. */
export function stopErosion(): void {
  setChunkGate(null)
  setFarGate(null)
  active?.dispose()
  active = null
}
