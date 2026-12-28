// Настоящий воркер в потоке Node: мешинг-воркер собирается esbuild в отдельный модуль,
// задание уходит через postMessage, куски возвращаются и склеиваются в тот же результат, что и на главном потоке.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import * as esbuild from 'esbuild'
import { fromWire, type MeshReply } from '../src/engine/volume/mesh-worker-core'
import { mergeSurfaceMeshes, surfaceNetsChunked, type SdfGrid, type SurfaceMesh } from '../src/engine/volume/surface-nets'

const SHIM = `import { parentPort as __port } from 'node:worker_threads';
globalThis.self = globalThis;
globalThis.postMessage = (message, transfer) => __port.postMessage(message, transfer);
__port.on('message', (data) => globalThis.onmessage?.({ data }));
`

async function main() {
  const built = await esbuild.build({
    entryPoints: [path.resolve('src/engine/volume/mesh.worker.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    banner: { js: SHIM },
  })
  const dir = mkdtempSync(path.join(tmpdir(), 'archon-mesh-worker-'))
  const file = path.join(dir, 'mesh-worker.mjs')
  writeFileSync(file, built.outputFiles[0].text)

  const n = 50, cell = 0.25, r = 4
  const half = ((n - 1) * cell) / 2
  const origin: [number, number, number] = [-half, -half, -half]
  const values = new Float32Array(n * n * n)
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        values[x + n * (y + n * z)] = Math.hypot(origin[0] + x * cell, origin[1] + y * cell, origin[2] + z * cell) - r
  const grid: SdfGrid = { nx: n, ny: n, nz: n, cell, origin, values }

  const worker = new Worker(file)
  const parts: SurfaceMesh[] = []
  let total = -1
  const done = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('воркер не ответил за 20 с')), 20000)
    worker.on('message', (reply: MeshReply) => {
      if (reply.type === 'error') {
        clearTimeout(timer)
        reject(new Error(reply.message))
        return
      }
      if (reply.total === 0) {
        clearTimeout(timer)
        resolve()
        return
      }
      total = reply.total
      parts[reply.index] = fromWire(reply.mesh)
      if (parts.filter(Boolean).length === total) {
        clearTimeout(timer)
        resolve()
      }
    })
    worker.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
  })
  worker.postMessage({ type: 'job', jobId: 1, chunkCells: 8, grid: { ...grid, values: values.slice() } })
  await done
  await worker.terminate()
  rmSync(dir, { recursive: true, force: true })

  const merged = mergeSurfaceMeshes(parts)
  const reference = surfaceNetsChunked(grid, 8)
  assert.equal(total, parts.length, 'пришли все куски')
  assert.equal(merged.indices.length, reference.indices.length, 'треугольники совпадают с главным потоком')
  assert.equal(merged.positions.length, reference.positions.length, 'вершины совпадают с главным потоком')
  console.log(`volume-mesh-worker-thread: ok (${total} кусков, ${merged.indices.length / 3} треугольников)`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
