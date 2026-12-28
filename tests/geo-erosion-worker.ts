// Ядро и клиент воркера эрозии в Node: очередь, отмена, отказ на плохом входе без остановки, результат совпадает.
import assert from 'node:assert/strict'
import { computeErosionTile, type ErosionTileSpec } from '../src/engine/geography/erosion-tile'
import { createErosionWorkerCore, type ErosionReply, type ErosionRequest } from '../src/engine/geography/erosion-worker-core'
import { ErosionWorkerClient, type ErosionWorkerLike } from '../src/engine/geography/erosion-worker-client'

const spec = (i: number): ErosionTileSpec => ({ i, j: 0, grid: { step: 32, originX: 0, originZ: 0 }, cell: 4, erosion: { droplets: 600, seed: 1 } })

// Фейковый воркер: гоняет ядро асинхронно (как настоящий воркер, по одному участку за тик).
function fakeWorker(): ErosionWorkerLike {
  let onmessage: ((e: { data: unknown }) => void) | null = null
  const core = createErosionWorkerCore((reply: ErosionReply) => setTimeout(() => onmessage?.({ data: reply }), 0))
  const pump = () => {
    if (core.step()) setTimeout(pump, 0)
  }
  return {
    postMessage(message: unknown) {
      core.handle(message as ErosionRequest)
      setTimeout(pump, 0)
    },
    get onmessage() {
      return onmessage
    },
    set onmessage(v) {
      onmessage = v
    },
    onerror: null,
    terminate() {},
  }
}

async function main() {
  // 1. Ядро: отмена убирает задание из очереди; остальные отвечают; результат совпадает с прямым вызовом.
  const replies: ErosionReply[] = []
  const core = createErosionWorkerCore((r) => replies.push(r))
  core.handle({ type: 'tile', jobId: 1, spec: spec(0) })
  core.handle({ type: 'tile', jobId: 2, spec: spec(1) })
  core.handle({ type: 'tile', jobId: 3, spec: spec(2) })
  core.handle({ type: 'cancel', jobId: 2 })
  assert.equal(core.pending, 2, 'после отмены в очереди 2')
  while (core.step());
  assert.deepEqual(replies.map((r) => r.jobId), [1, 3], 'отменённое задание не отвечает')
  const direct = computeErosionTile(spec(0))
  const first = replies[0]
  assert.ok(first.type === 'tile')
  assert.deepEqual(Array.from(first.result.delta), Array.from(direct.delta), 'результат ядра = прямой вызов')

  // 2. Плохой вход: ответ error, очередь не останавливается.
  const r2: ErosionReply[] = []
  const core2 = createErosionWorkerCore((r) => r2.push(r))
  core2.handle({ type: 'tile', jobId: 10, spec: { ...spec(0), cell: 0 } })
  core2.handle({ type: 'tile', jobId: 11, spec: spec(1) })
  while (core2.step());
  assert.equal(r2[0].type, 'error', 'плохой вход — ошибка')
  assert.equal(r2[1].type, 'tile', 'следующее задание отвечает')

  // 3. Клиент: запрос даёт поправку, совпадающую с прямым вызовом.
  const client = new ErosionWorkerClient(fakeWorker)
  const ok = client.request(spec(0))
  const got = await ok.promise
  assert.deepEqual(Array.from(got.delta), Array.from(direct.delta), 'клиент отдаёт тот же результат')

  // 4. Клиент: отмена отклоняет Promise, плохой вход — ошибкой с текстом.
  const cancelled = client.request(spec(1))
  client.cancel(cancelled.jobId)
  await assert.rejects(cancelled.promise, /отменено/, 'отмена отклоняет Promise')
  const bad = client.request({ ...spec(2), cell: 0 })
  await assert.rejects(bad.promise, /erosion-tile/, 'плохой вход — ошибка с текстом')

  // 5. Клиент: dispose отклоняет висящие запросы.
  const pendingBeforeStop = client.request(spec(3))
  client.dispose()
  await assert.rejects(pendingBeforeStop.promise, /воркер остановлен/, 'dispose отклоняет висящие')

  console.log('geo-erosion-worker: ok (очередь, отмена, плохой вход без остановки, клиент, dispose)')
}

main()
