/**
 * Рантайм эрозии: держит кэш участков, запрашивает недостающие у воркера и ставит подмену базовой высоты.
 * Чанк готов, когда готовы все его участки (erosion-schedule.ts). Пока чанк не готов, его не строят.
 *
 * По умолчанию выключен: подмена не задана, мир идёт по natural-рельефу. Включение — явный вызов `enable`.
 * Фабрика воркера подставляется снаружи (в мире — erosion-worker-factory, в тестах — фейк).
 */
import { setBaseHeightOverride } from '../terrain/base-override'
import { setChunkGate } from '../world/chunk-gate'
import { naturalHeightAt } from '../terrain/natural'
import { ErosionField } from './erosion-field'
import { ErosionWorkerClient, type ErosionWorkerLike } from './erosion-worker-client'
import { chunkErosionReady, tilesForChunk } from './erosion-schedule'
import type { TileGrid } from './erosion-blend'
import type { ErosionOptions } from './erosion'

export interface ErosionRuntimeOptions {
  grid: TileGrid
  /** Клетка поправки, м. */
  cell: number
  erosion: Partial<ErosionOptions>
  /** Размер чанка, м (CHUNK в конфигурации мира). */
  chunkSize: number
  createWorker: () => ErosionWorkerLike
}

export class ErosionRuntime {
  private readonly field: ErosionField
  private readonly client: ErosionWorkerClient
  private readonly inFlight = new Set<string>()
  private readonly failed = new Map<string, string>()
  private enabled = false

  constructor(private readonly opts: ErosionRuntimeOptions) {
    this.field = new ErosionField({ grid: opts.grid, cell: opts.cell, erosion: opts.erosion })
    this.client = new ErosionWorkerClient(opts.createWorker)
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
   * Готов ли чанк. Если нет — запрашивает недостающие участки (по одному запросу на участок) и возвращает false.
   * Участок с ошибкой не запрашивается повторно: причина лежит в `failures()`.
   */
  ensureChunk(cx: number, cz: number): boolean {
    const { grid, chunkSize } = this.opts
    let ready = true
    for (const t of tilesForChunk(cx, cz, chunkSize, grid)) {
      const key = `${t.i},${t.j}`
      if (this.field.isReady(t.i, t.j)) continue
      ready = false
      if (this.inFlight.has(key) || this.failed.has(key)) continue
      this.inFlight.add(key)
      const { promise } = this.client.request({ i: t.i, j: t.j, grid, cell: this.opts.cell, erosion: this.opts.erosion })
      promise.then(
        (result) => {
          this.inFlight.delete(key)
          this.field.insertTile(result, t.i, t.j)
        },
        (error: unknown) => {
          this.inFlight.delete(key)
          this.failed.set(key, error instanceof Error ? error.message : String(error))
        },
      )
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

  dispose(): void {
    this.disable()
    this.client.dispose()
    this.inFlight.clear()
  }
}

/** Флаг эрозии: `?erosion=1` в адресе или `archon.erosion` = '1' в хранилище. По умолчанию выключен. */
export const EROSION_FLAG = 'erosion'
export const EROSION_STORAGE_KEY = 'archon.erosion'

export function erosionEnabled(search: string, stored: string | null): boolean {
  return new URLSearchParams(search).get(EROSION_FLAG) === '1' || stored === '1'
}

let active: ErosionRuntime | null = null

/**
 * Запускает эрозию для мира: runtime, подмена высоты и шлюз построения чанков. Без флага ничего не делает.
 * Повторный вызов сначала останавливает прежний runtime.
 */
export function startErosionIfEnabled(search: string, stored: string | null, opts: Omit<ErosionRuntimeOptions, 'erosion' | 'grid' | 'cell'>): ErosionRuntime | null {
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
  active = rt
  return rt
}

/** Останавливает эрозию: шлюз снят, подмена высоты снята, воркер остановлен. */
export function stopErosion(): void {
  setChunkGate(null)
  active?.dispose()
  active = null
}
