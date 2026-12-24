/**
 * Очередь мешинга с бюджетом времени на кадр. Куски строятся по одному:
 * кадр не ждёт всю пещеру целиком. Очередь не знает про Three.js и про воркеры:
 * позже её можно перенести в воркер, не меняя интерфейс.
 */
import { mergeSurfaceMeshes, meshChunk, planChunks, type SdfGrid, type SurfaceMesh } from './surface-nets'

interface Job {
  id: string
  grid: SdfGrid
  chunkCells: number
  pending: [number, number, number][]
  parts: SurfaceMesh[]
  result: SurfaceMesh | null
}

export interface MeshQueueStats {
  queued: number
  chunksDone: number
  lastPumpChunks: number
}

export class VolumeMeshQueue {
  private readonly jobs: Job[] = []
  private readonly results = new Map<string, SurfaceMesh>()
  private chunksDone = 0
  private lastPumpChunks = 0

  constructor(private readonly clock: () => number = () => performance.now()) {}

  /** Ставит поле в очередь. Повторный id заменяет старое задание. */
  enqueue(id: string, grid: SdfGrid, chunkCells: number) {
    this.cancel(id)
    this.results.delete(id)
    const pending = planChunks(grid, chunkCells)
    const job: Job = { id, grid, chunkCells, pending, parts: [], result: null }
    if (pending.length === 0) {
      job.result = mergeSurfaceMeshes([])
      this.results.set(id, job.result)
      return
    }
    this.jobs.push(job)
  }

  /**
   * Строит куски, пока не выйдет бюджет. За один вызов всегда делается хотя бы один кусок,
   * иначе очередь не продвинется при маленьком бюджете.
   */
  pump(budgetMs: number): number {
    const start = this.clock()
    let done = 0
    while (this.jobs.length > 0) {
      const job = this.jobs[0]
      const c0 = job.pending.shift()!
      job.parts.push(meshChunk(job.grid, job.chunkCells, c0))
      done++
      this.chunksDone++
      if (job.pending.length === 0) {
        job.result = mergeSurfaceMeshes(job.parts)
        this.results.set(job.id, job.result)
        this.jobs.shift()
      }
      if (this.clock() - start >= budgetMs) break
    }
    this.lastPumpChunks = done
    return done
  }

  /** Готовый результат задания или null, пока оно не закончено. Результат выдаётся один раз. */
  take(id: string): SurfaceMesh | null {
    const mesh = this.results.get(id) ?? null
    if (mesh) this.results.delete(id)
    return mesh
  }

  cancel(id: string) {
    const index = this.jobs.findIndex((job) => job.id === id)
    if (index >= 0) this.jobs.splice(index, 1)
  }

  stats(): MeshQueueStats {
    return { queued: this.jobs.length, chunksDone: this.chunksDone, lastPumpChunks: this.lastPumpChunks }
  }
}
