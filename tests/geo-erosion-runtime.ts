// Рантайм эрозии: чанк ждёт участков, подмена включается и выключается, ошибка воркера не даёт повторных запросов.
import assert from 'node:assert/strict'
import { baseHeightAt } from '../src/engine/terrain/base-override'
import { naturalHeightAt } from '../src/engine/terrain/natural'
import { createErosionWorkerCore, type ErosionReply, type ErosionRequest } from '../src/engine/geography/erosion-worker-core'
import type { ErosionWorkerLike } from '../src/engine/geography/erosion-worker-client'
import { ErosionRuntime, discTiles, erosionEnabled, startErosionIfEnabled, stopErosion } from '../src/engine/geography/erosion-runtime'
import { chunkGateOpen, farGateOpen } from '../src/engine/world/chunk-gate'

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

  // 5. Флаг: по умолчанию выключен; `?erosion=1` или хранилище '1' включают.
  assert.equal(erosionEnabled('', null), false, 'по умолчанию выключено')
  assert.equal(erosionEnabled('?erosion=1', null), true)
  assert.equal(erosionEnabled('?erosion=0', null), false)
  assert.equal(erosionEnabled('', '1'), true)

  // 6. Без флага: шлюз открыт, подмены нет.
  const off = startErosionIfEnabled('', null, { chunkSize: 64, createWorker: fakeWorker }, 300)
  assert.equal(off, null, 'без флага runtime не создаётся')
  assert.equal(chunkGateOpen(3, -2), true, 'без флага шлюз открыт')

  // 7. С флагом: шлюз закрыт, пока участки не готовы; stop возвращает всё как было.
  const on = startErosionIfEnabled('?erosion=1', null, { chunkSize: 64, createWorker: fakeWorker }, 300)
  assert.ok(on, 'с флагом runtime создан')
  assert.equal(chunkGateOpen(0, 0), false, 'шлюз закрыт, участков нет')
  await waitFor(() => chunkGateOpen(0, 0))
  assert.equal(chunkGateOpen(0, 0), true, 'после готовности шлюз открыт')
  stopErosion()
  assert.equal(chunkGateOpen(0, 0), true, 'stop снимает шлюз')
  assert.equal(baseHeightAt(5, 7), naturalHeightAt(5, 7), 'stop снимает подмену')

  // 8. Дальний круг: шлюз закрыт, пока все участки круга не готовы; после stop снят.
  const farRt = startErosionIfEnabled('?erosion=1', null, { chunkSize: 64, createWorker: fakeWorker }, 300)
  assert.ok(farRt)
  assert.equal(farGateOpen(0, 0), false, 'круг не готов')
  // Боевые 20 000 капель: ~60 участков по ~81 мс, ожидание длиннее стандартного.
  await waitFor(() => farGateOpen(0, 0), 30000)
  stopErosion()
  assert.equal(farGateOpen(0, 0), true, 'stop снимает шлюз дальнего круга')

  // 9. Размер круга: 4200 м — порядка 3600 участков (замер: 3577 при +1 шаг; здесь +2 шага).
  const big = discTiles(0, 0, 4200, { step: 128, originX: 0, originZ: 0 }).length
  assert.ok(big > 3500 && big < 4200, `участков в круге 4200 м: ${big}`)

  // 10. Приоритет: участки чанка идут раньше участков круга, даже если круг поставлен первым.
  const prio = new ErosionRuntime({ grid: { step: 128, originX: 0, originZ: 0 }, cell: 4, erosion: { droplets: 600, seed: 3 }, chunkSize: 64, workers: 1, createWorker: fakeWorker })
  prio.ensureDisc(0, 0, 2000)
  await waitFor(() => prio.load().queued + prio.load().inFlight > 100)
  const discBefore = prio.load().queued + prio.load().inFlight
  assert.equal(prio.ensureChunk(40, 40), false)
  await waitFor(() => prio.isChunkReady(40, 40))
  const discLeft = prio.load().queued + prio.load().inFlight
  assert.ok(discLeft > 0, 'круг ещё не готов, когда чанк готов (приоритет чанка)')
  assert.ok(discLeft >= discBefore - 40, `чанк прошёл вперёд круга: до ${discBefore}, после ${discLeft}`)
  prio.dispose()

  // 11. Пул: при трёх воркерах все три создаются и берут работу.
  let made = 0
  const pool = new ErosionRuntime({ grid: { step: 128, originX: 0, originZ: 0 }, cell: 4, erosion: { droplets: 600, seed: 3 }, chunkSize: 64, workers: 3, createWorker: () => { made++; return fakeWorker() } })
  pool.ensureDisc(0, 0, 600)
  await waitFor(() => pool.load().queued === 0 && pool.load().inFlight === 0)
  assert.equal(made, 3, 'пул создаёт три воркера')
  pool.dispose()

  console.log('geo-erosion-runtime: ok (чанк ждёт участков, подмена вкл/выкл, ошибка без повторов, dispose, флаг, шлюз, круг, приоритет, пул)')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
