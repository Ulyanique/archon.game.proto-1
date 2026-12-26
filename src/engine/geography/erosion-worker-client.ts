/**
 * Клиент воркера эрозии на главном потоке. Запрос участка возвращает Promise с поправкой.
 * Фабрика воркера подставляется снаружи: в тестах — объект, который гонит ядро в той же памяти.
 */
import type { ErosionReply, ErosionRequest } from './erosion-worker-core'
import type { ErosionTileResult, ErosionTileSpec } from './erosion-tile'

export interface ErosionWorkerLike {
  postMessage(message: unknown): void
  onmessage: ((event: { data: unknown }) => void) | null
  onerror: ((event: unknown) => void) | null
  terminate(): void
}

export class ErosionWorkerClient {
  private worker: ErosionWorkerLike | null = null
  private nextJobId = 1
  private readonly waiting = new Map<number, { resolve: (r: ErosionTileResult) => void; reject: (e: Error) => void }>()

  constructor(private readonly createWorker: () => ErosionWorkerLike) {}

  /** Просит участок. Возвращает Promise; отмена отклоняет его ошибкой 'отменено'. */
  request(spec: ErosionTileSpec): { jobId: number; promise: Promise<ErosionTileResult> } {
    const jobId = this.nextJobId++
    const promise = new Promise<ErosionTileResult>((resolve, reject) => this.waiting.set(jobId, { resolve, reject }))
    this.send({ type: 'tile', jobId, spec })
    return { jobId, promise }
  }

  cancel(jobId: number) {
    const w = this.waiting.get(jobId)
    if (!w) return
    this.waiting.delete(jobId)
    w.reject(new Error('отменено'))
    this.send({ type: 'cancel', jobId })
  }

  dispose() {
    for (const [jobId, w] of this.waiting) w.reject(new Error(`воркер остановлен (задание ${jobId})`))
    this.waiting.clear()
    this.worker?.terminate()
    this.worker = null
  }

  private send(message: ErosionRequest) {
    const worker = this.ensure()
    worker.postMessage(message)
  }

  private ensure(): ErosionWorkerLike {
    if (this.worker) return this.worker
    const worker = this.createWorker()
    worker.onmessage = (event) => this.onReply(event.data as ErosionReply)
    worker.onerror = (event) => this.onFailure(event)
    this.worker = worker
    return worker
  }

  private onReply(reply: ErosionReply) {
    const w = this.waiting.get(reply.jobId)
    if (!w) return
    this.waiting.delete(reply.jobId)
    if (reply.type === 'tile') w.resolve(reply.result)
    else w.reject(new Error(reply.message))
  }

  private onFailure(event: unknown) {
    const message = event instanceof Error ? event.message : 'ошибка воркера эрозии'
    for (const [jobId, w] of this.waiting) w.reject(new Error(`${message} (задание ${jobId})`))
    this.waiting.clear()
  }
}
