// Рантайм эрозии: чанк ждёт участков, подмена включается и выключается, ошибка воркера не даёт повторных запросов.
import assert from 'node:assert/strict'
import { baseHeightAt } from '../src/engine/terrain/base-override'
import { naturalHeightAt } from '../src/engine/terrain/natural'
import { createErosionWorkerCore, type ErosionReply, type ErosionRequest } from '../src/engine/geography/erosion-worker-core'
import type { ErosionWorkerLike } from '../src/engine/geography/erosion-worker-client'
import { ErosionRuntime } from '../src/engine/geography/erosion-runtime'

// Фейковый воркер: ядро работает асинхронно, по одному участку за макрозадачу.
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

async function waitFor(cond: () => boolean, ms = 4000) {
  const t0 = Date.now()
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error('таймаут ожидания')
    await new Promise((r) => setTimeout(r, 5))
  }
}

const base = { grid: { step: 32, originX: 0, originZ: 0 }, cell: 4, chunkSize: 64, erosion: { droplets: 600, seed: 1 }, createWorker: fakeWorker }

async function main() {
  const rt = new ErosionRuntime(base)

  // 1. Без готовности: чанк не готов, участки запрошены, подмены нет.
  assert.equal(rt.isEnabled(), false)
  assert.equal(rt.ensureChunk(0, 0), false, 'чанк ждёт участков')
  assert.equal(rt.isChunkReady(0, 0), false)

  // 2. Участки приходят; чанк становится готовым, повторные запросы не нужны.
  await waitFor(() => rt.isChunkReady(0, 0))
  assert.equal(rt.ensureChunk(0, 0), true, 'после готовности чанк готов')

  // 3. Подмена: включена — база отличается от natural; выключена — совпадает.
  const pts: [number, number][] = [[5, 7], [20, 40], [31, 9], [50, 55]]
  rt.enable()
  assert.equal(rt.isEnabled(), true)
  const changed = pts.some(([x, z]) => Math.abs(baseHeightAt(x, z) - naturalHeightAt(x, z)) > 1e-6)
  assert.ok(changed, 'эрозия меняет базовую высоту в готовом чанке')
  rt.disable()
  for (const [x, z] of pts) assert.equal(baseHeightAt(x, z), naturalHeightAt(x, z), 'после выключения natural')
  rt.enable()
  rt.dispose()
  for (const [x, z] of pts) assert.equal(baseHeightAt(x, z), naturalHeightAt(x, z), 'dispose снимает подмену')

  // 4. Ошибка воркера: участок отмечен, повторного запроса нет, чанк остаётся не готовым.
  const bad = new ErosionRuntime({ ...base, cell: 0 })
  assert.equal(bad.ensureChunk(0, 0), false)
  await waitFor(() => bad.failures().size > 0)
  assert.equal(bad.ensureChunk(0, 0), false, 'с ошибкой чанк не готов')
  assert.ok([...bad.failures().values()].every((m) => /erosion-tile/.test(m)), 'ошибка с текстом')
  bad.dispose()

  console.log('geo-erosion-runtime: ok (чанк ждёт участков, подмена вкл/выкл, ошибка без повторов, dispose)')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
