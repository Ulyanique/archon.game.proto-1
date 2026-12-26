/**
 * Клиент воркера мешинга на главном потоке. Принимает куски, склеивает их и отдаёт готовую поверхность.
 * Фабрика воркера подставляется снаружи: в Node и в тестах можно передать любой объект с тем же интерфейсом.
 */
import type { CaveWorld } from './cave-field'
import { fromWire, type MeshReply, type MeshRequest, type WireGrid } from './mesh-worker-core'
import { mergeSurfaceMeshes, type SdfGrid, type SurfaceMesh } from './surface-nets'

export interface MeshWorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void
  onmessage: ((event: { data: unknown }) => void) | null
  onerror: ((event: unknown) => void) | null
  terminate(): void
}

interface Pending {
  id: string
  parts: SurfaceMesh[]
  received: number
  total: number
}

export class VolumeMeshWorkerClient {
  private worker: MeshWorkerLike | null = null
  private nextJobId = 1
  private readonly jobs = new Map<number, Pending>()
  private readonly jobByName = new Map<string, number>()
  private readonly results = new Map<string, SurfaceMesh>()
  private readonly errors = new Map<string, string>()

  constructor(private readonly createWorker: () => MeshWorkerLike) {}

  /** Ставит поле в очередь воркера. Повторный id заменяет старое задание. */
  enqueue(id: string, grid: SdfGrid, chunkCells: number) {
    this.begin(id, (jobId) => {
      // Копия значений: буфер переносится в воркер, и исходное поле остаётся у вызывающего.
      const values = grid.values.slice()
      const wire: WireGrid = { nx: grid.nx, ny: grid.ny, nz: grid.nz, cell: grid.cell, origin: [...grid.origin], offset: grid.offset ? [...grid.offset] : undefined, values }
      return [{ type: 'job', jobId, grid: wire, chunkCells }, [values.buffer]]
    })
  }

  /** Пещера: поле породы считает воркер по `world`, главный поток только получает куски. */
  enqueueCave(id: string, world: CaveWorld, min: readonly [number, number, number], cell: number, dims: readonly [number, number, number], chunkCells: number) {
    this.begin(id, (jobId) => [{ type: 'cave', jobId, world, min: [min[0], min[1], min[2]], cell, dims: [dims[0], dims[1], dims[2]], chunkCells }, []])
  }

  private begin(id: string, build: (jobId: number) => [MeshRequest, Transferable[]]) {
    this.cancel(id)
    this.results.delete(id)
    this.errors.delete(id)
    const jobId = this.nextJobId++
    this.jobs.set(jobId, { id, parts: [], received: 0, total: -1 })
    this.jobByName.set(id, jobId)
    const [message, transfer] = build(jobId)
    this.send(message, transfer)
  }

  cancel(id: string) {
    const jobId = this.jobByName.get(id)
    if (jobId === undefined) return
    this.jobByName.delete(id)
    this.jobs.delete(jobId)
    this.send({ type: 'cancel', jobId }, [])
  }

  /** Готовая поверхность или null. Результат выдаётся один раз. */
  take(id: string): SurfaceMesh | null {
    const mesh = this.results.get(id) ?? null
    if (mesh) this.results.delete(id)
    return mesh
  }

  /** Текст ошибки задания, если воркер не смог его выполнить. */
  error(id: string): string | null {
    return this.errors.get(id) ?? null
  }

  pending(): number {
    return this.jobs.size
  }

  dispose() {
    this.worker?.terminate()
    this.worker = null
    for (const job of this.jobs.values()) this.errors.set(job.id, 'воркер остановлен')
    this.jobs.clear()
    this.jobByName.clear()
  }

  private send(message: MeshRequest, transfer: Transferable[]) {
    if (!this.worker) this.start()
    this.worker!.postMessage(message, transfer)
  }

  private start() {
    const worker = this.createWorker()
    worker.onmessage = (event) => this.onReply(event.data as MeshReply)
    worker.onerror = () => this.failAll('ошибка воркера')
    this.worker = worker
  }

  private failAll(message: string) {
    for (const job of this.jobs.values()) this.errors.set(job.id, message)
    this.jobs.clear()
    this.jobByName.clear()
    this.worker?.terminate()
    this.worker = null
  }

  private onReply(reply: MeshReply) {
    const job = this.jobs.get(reply.jobId)
    if (!job) return
    if (reply.type === 'error') {
      this.errors.set(job.id, reply.message)
      this.finish(reply.jobId, job)
      return
    }
    if (reply.total === 0) {
      this.results.set(job.id, mergeSurfaceMeshes([]))
      this.finish(reply.jobId, job)
      return
    }
    job.total = reply.total
    job.parts[reply.index] = fromWire(reply.mesh)
    job.received++
    if (job.received === job.total) {
      this.results.set(job.id, mergeSurfaceMeshes(job.parts))
      this.finish(reply.jobId, job)
    }
  }

  private finish(jobId: number, job: Pending) {
    this.jobs.delete(jobId)
    if (this.jobByName.get(job.id) === jobId) this.jobByName.delete(job.id)
  }
}
