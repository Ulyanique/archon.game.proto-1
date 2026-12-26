/**
 * Ядро воркера эрозии: очередь участков, протокол и ответы. Без DOM и без Worker: тесты гоняют его в Node.
 * Оболочка (erosion.worker.ts, следующий шаг) передаёт сюда сообщения и отправляет ответы.
 *
 * Протокол:
 *   запрос:  { type: 'tile', jobId, spec }  или  { type: 'cancel', jobId }
 *   ответ:   { type: 'tile', jobId, result }  или  { type: 'error', jobId, message }
 * Одна капля-участок за шаг (`step`), чтобы не блокировать поток дольше одного участка.
 * Ошибка входа возвращается ответом error; очередь не останавливается.
 */
import { computeErosionTile, type ErosionTileResult, type ErosionTileSpec } from './erosion-tile'

export type ErosionRequest =
  | { type: 'tile'; jobId: number; spec: ErosionTileSpec }
  | { type: 'cancel'; jobId: number }

export type ErosionReply =
  | { type: 'tile'; jobId: number; result: ErosionTileResult }
  | { type: 'error'; jobId: number; message: string }

export interface ErosionWorkerCore {
  handle(request: ErosionRequest): void
  /** Считает одно задание из очереди. Возвращает false, если очередь пуста. */
  step(): boolean
  /** Заданий в очереди. */
  readonly pending: number
}

export function createErosionWorkerCore(reply: (message: ErosionReply) => void): ErosionWorkerCore {
  const queue: { jobId: number; spec: ErosionTileSpec }[] = []
  return {
    handle(request) {
      if (request.type === 'cancel') {
        const at = queue.findIndex((q) => q.jobId === request.jobId)
        if (at >= 0) queue.splice(at, 1)
        return
      }
      queue.push({ jobId: request.jobId, spec: request.spec })
    },
    step() {
      const job = queue.shift()
      if (!job) return false
      try {
        reply({ type: 'tile', jobId: job.jobId, result: computeErosionTile(job.spec) })
      } catch (error) {
        reply({ type: 'error', jobId: job.jobId, message: error instanceof Error ? error.message : String(error) })
      }
      return true
    },
    get pending() {
      return queue.length
    },
  }
}
