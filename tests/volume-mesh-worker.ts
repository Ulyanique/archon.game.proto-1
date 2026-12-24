// Протокол воркера мешинга и клиент: совпадение с полным мешингом, отмена, ошибки, замена задания.
import assert from 'node:assert/strict'
import { createMeshWorkerCore, type MeshReply, type MeshRequest } from '../src/engine/volume/mesh-worker-core'
import { VolumeMeshWorkerClient, type MeshWorkerLike } from '../src/engine/volume/mesh-worker-client'
import { surfaceNetsChunked, type SdfGrid } from '../src/engine/volume/surface-nets'

function sphereGrid(n: number, cell: number, r: number): SdfGrid {
  const half = ((n - 1) * cell) / 2
  const origin: [number, number, number] = [-half, -half, -half]
  const values = new Float32Array(n * n * n)
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        values[x + n * (y + n * z)] = Math.hypot(origin[0] + x * cell, origin[1] + y * cell, origin[2] + z * cell) - r
  return { nx: n, ny: n, nz: n, cell, origin, values }
}

// Имитация воркера в этом же процессе: ответы приходят асинхронно, как из настоящего потока.
function fakeWorker(): MeshWorkerLike & { sent: MeshRequest[] } {
  const sent: MeshRequest[] = []
  const worker: MeshWorkerLike & { sent: MeshRequest[] } = {
    sent,
    onmessage: null,
    onerror: null,
    postMessage(message: unknown) {
      sent.push(message as MeshRequest)
      core.handle(message as MeshRequest)
    },
    terminate() {},
  }
  const core = createMeshWorkerCore((reply: MeshReply) => {
    setTimeout(() => worker.onmessage?.({ data: reply }), 0)
  })
  return worker
}

async function waitFor(check: () => boolean, label: string) {
  for (let i = 0; i < 500; i++) {
    if (check()) return
    await new Promise((r) => setTimeout(r, 2))
  }
  throw new Error(`не дождались: ${label}`)
}

async function main() {
  const grid = sphereGrid(50, 0.25, 4)

  // 1. Клиент склеивает куски воркера в то же, что и полный мешинг.
  {
    const client = new VolumeMeshWorkerClient(() => fakeWorker())
    client.enqueue('sphere', grid, 8)
    await waitFor(() => client.take('sphere') !== null || client.error('sphere') !== null, 'результат')
    // take() уже забрал результат; повторим, сохранив ссылку.
    client.enqueue('sphere2', grid, 8)
    let mesh: ReturnType<typeof client.take> = null
    await waitFor(() => {
      mesh = client.take('sphere2')
      return mesh !== null
    }, 'результат 2')
    const whole = surfaceNetsChunked(grid, 8)
    assert.equal(mesh!.indices.length, whole.indices.length, 'число треугольников')
    assert.equal(mesh!.positions.length, whole.positions.length, 'число вершин')
    assert.equal(client.pending(), 0)
    client.dispose()
  }

  // 2. Клиент отправляет воркеру копию значений: исходное поле у вызывающего не отдаётся на перенос.
  {
    const worker = fakeWorker()
    const client = new VolumeMeshWorkerClient(() => worker)
    const g = sphereGrid(20, 0.5, 2)
    client.enqueue('copy', g, 8)
    assert.ok(g.values.byteLength > 0 && g.values[0] === g.values[0], 'буфер исходного поля не отсоединён переносом')
    await waitFor(() => client.take('copy') !== null, 'копия')
    client.dispose()
  }

  // 3. Отмена до первого куска: воркер ничего не строит, результата нет.
  {
    const client = new VolumeMeshWorkerClient(() => fakeWorker())
    client.enqueue('cancel', grid, 8)
    client.cancel('cancel')
    await new Promise((r) => setTimeout(r, 30))
    assert.equal(client.take('cancel'), null)
    assert.equal(client.pending(), 0)
    client.dispose()
  }

  // 4. Битое задание: клиент получает ошибку, а не зависание. Нулевой кусок отвергается.
  {
    const client = new VolumeMeshWorkerClient(() => fakeWorker())
    client.enqueue('bad', grid, 0)
    await waitFor(() => client.error('bad') !== null, 'ошибка')
    assert.match(client.error('bad')!, /размер куска/)
    client.dispose()
  }

  // 5. Поле не того размера отвергается.
  {
    const client = new VolumeMeshWorkerClient(() => fakeWorker())
    client.enqueue('short', { ...grid, values: new Float32Array(10) }, 8)
    await waitFor(() => client.error('short') !== null, 'ошибка размера')
    assert.match(client.error('short')!, /поле не совпадает/)
    client.dispose()
  }

  // 6. Повторный enqueue с тем же id: старое задание отменено, в результате только новое.
  {
    const client = new VolumeMeshWorkerClient(() => fakeWorker())
    client.enqueue('again', grid, 8)
    client.enqueue('again', grid, 16)
    assert.equal(client.pending(), 1)
    let mesh: ReturnType<typeof client.take> = null
    await waitFor(() => {
      mesh = client.take('again')
      return mesh !== null
    }, 'замена')
    assert.equal(mesh!.indices.length, surfaceNetsChunked(grid, 16).indices.length)
    client.dispose()
  }

  // 7. Ядро само: задание из одного куска шлёт один ответ с total = 1 и переносит буферы.
  {
    const transfers: number[] = []
    const core = createMeshWorkerCore((reply, transfer) => {
      if (reply.type === 'chunk') transfers.push(transfer.length)
    }, (fn) => fn())
    core.handle({ type: 'job', jobId: 9, chunkCells: 256, grid: { nx: 3, ny: 3, nz: 3, cell: 1, origin: [0, 0, 0], values: new Float32Array(27).fill(1) } })
    assert.deepEqual(transfers, [4], 'пустой кусок: четыре буфера переданы')
  }

  console.log('volume-mesh-worker: ok')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
