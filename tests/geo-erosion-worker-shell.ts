// Оболочка воркера эрозии: модуль грузится в окружении воркера (self), принимает запрос и отвечает поправкой.
import assert from 'node:assert/strict'
import { computeErosionTile, type ErosionTileSpec } from '../src/engine/geography/erosion-tile'
import type { ErosionReply } from '../src/engine/geography/erosion-worker-core'

const spec: ErosionTileSpec = { i: 0, j: 0, grid: { step: 32, originX: 0, originZ: 0 }, cell: 4, erosion: { droplets: 600, seed: 1 } }

async function main() {
  const posted: ErosionReply[] = []
  const fakeSelf: Record<string, unknown> = {
    postMessage: (m: ErosionReply) => posted.push(m),
    onmessage: null,
  }
  ;(globalThis as Record<string, unknown>).self = fakeSelf
  await import('../src/engine/geography/erosion.worker')
  const onmessage = fakeSelf.onmessage as (e: { data: unknown }) => void
  assert.equal(typeof onmessage, 'function', 'оболочка поставила обработчик сообщений')

  onmessage({ data: { type: 'tile', jobId: 7, spec } })
  onmessage({ data: { type: 'tile', jobId: 8, spec: { ...spec, cell: 0 } } })
  // Ждём, пока макрозадачи отработают.
  for (let k = 0; k < 200 && posted.length < 2; k++) await new Promise((r) => setTimeout(r, 5))

  const ok = posted.find((r) => r.jobId === 7)
  const bad = posted.find((r) => r.jobId === 8)
  assert.ok(ok && ok.type === 'tile', 'участок ответил поправкой')
  assert.ok(bad && bad.type === 'error', 'плохой вход ответил ошибкой, а не зависанием')
  const direct = computeErosionTile(spec)
  assert.deepEqual(Array.from(ok.result.delta), Array.from(direct.delta), 'ответ совпадает с прямым вызовом')

  console.log('geo-erosion-worker-shell: ok (оболочка грузится в self, отвечает поправкой и ошибкой)')
}

main()
