import './stubs'
import assert from 'node:assert/strict'
import {
  probeWebGPU,
  startWebGPUProbe,
  webgpuProbeResult,
} from '../src/engine/webgpu-probe'

let destroyed = 0
const okAdapter = {
  info: { vendor: 'sim-vendor', architecture: 'swift', device: 'dev0', description: 'Software Adapter' },
  requestDevice: async () => ({
    limits: { maxBufferSize: 268435456, maxTextureDimension2D: 8192, maxComputeWorkgroupsPerDimension: 65535, ignored: 'nope' },
    destroy: () => { destroyed++ },
  }),
}

// ── нет WebGPU вовсе ──
assert.deepEqual(await probeWebGPU(null), { available: false, reason: 'no-gpu' })
assert.deepEqual(await probeWebGPU({}), { available: false, reason: 'no-gpu' })
assert.deepEqual(await probeWebGPU({ gpu: {} as never }), { available: false, reason: 'no-gpu' }, 'requestAdapter не функция — честный no-gpu, а не падение')
console.log('ok   WebGPU пробник: нет navigator.gpu — no-gpu без исключений')

// ── адаптер есть, устройство есть ──
const good = await probeWebGPU({ gpu: { requestAdapter: async () => okAdapter } })
assert.equal(good.available, true)
assert.deepEqual(good.adapter, { vendor: 'sim-vendor', architecture: 'swift', device: 'dev0', description: 'Software Adapter' })
assert.equal(good.limits?.maxBufferSize, 268435456)
assert.equal(good.limits?.maxTextureDimension2D, 8192)
assert.equal(good.limits?.ignored, undefined, 'нечисловые лимиты отброшены')
assert.equal(destroyed, 1, 'устройство разведки закрыто после чтения лимитов')
// GPUSupportedLimits в браузерах не всегда перечисляем: читаем по именам ключей.
const hiddenLimits: Record<string, unknown> = {}
Object.defineProperty(hiddenLimits, 'maxBufferSize', { value: 134217728, enumerable: false })
Object.defineProperty(hiddenLimits, 'maxTextureDimension2D', { value: 16384, enumerable: false })
const hidden = await probeWebGPU({
  gpu: { requestAdapter: async () => ({ info: {}, requestDevice: async () => ({ limits: hiddenLimits }) }) },
})
assert.equal(hidden.limits?.maxBufferSize, 134217728, 'неперечисляемые лимиты тоже прочитаны')
assert.equal(hidden.limits?.maxTextureDimension2D, 16384)
console.log('ok   WebGPU пробник: адаптер и устройство, факты и числовые лимиты')

// ── адаптер не выдан ──
const none = await probeWebGPU({ gpu: { requestAdapter: async () => null } })
assert.deepEqual(none, { available: false, reason: 'adapter-null' })
console.log('ok   WebGPU пробник: adapter-null не маскируется под доступность')

// ── ошибки не бросают наружу ──
const adapterBoom = await probeWebGPU({
  gpu: { requestAdapter: async () => { throw new Error('adapter boom') } },
})
assert.equal(adapterBoom.available, false)
assert.equal(adapterBoom.reason, 'adapter-error')
assert.match(adapterBoom.error ?? '', /adapter boom/)
const deviceBoom = await probeWebGPU({
  gpu: {
    requestAdapter: async () => ({
      info: { vendor: 'sim-vendor' },
      requestDevice: async () => { throw new Error('device boom') },
    }),
  },
})
assert.equal(deviceBoom.available, false)
assert.equal(deviceBoom.reason, 'device-error')
assert.equal(deviceBoom.adapter?.vendor, 'sim-vendor', 'факты адаптера сохраняются и при ошибке устройства')
const stringBoom = await probeWebGPU({
  gpu: { requestAdapter: async () => { throw 'plain string' } },
})
assert.equal(stringBoom.error, 'plain string', 'не-Error исключения тоже сворачиваются в текст')
console.log('ok   WebGPU пробник: adapter/device ошибки — результат, не исключение')

// ── кэш на процесс: второй старт не ходит в браузер заново ──
// В тестовом окружении navigator.gpu нет (см. stubs), поэтому итог — no-gpu;
// проверяем именно память и идемпотентность, а не конкретный браузер.
assert.equal(webgpuProbeResult(), null, 'до старта итога нет')
const first = startWebGPUProbe()
const second = startWebGPUProbe()
assert.strictEqual(first, second, 'повторный старт возвращает тот же промис')
const settled = await first
assert.deepEqual(settled, { available: false, reason: 'no-gpu' })
assert.strictEqual(webgpuProbeResult(), settled, 'итог запомнен для синхронного доступа')
console.log('ok   WebGPU пробник: старт один раз, итог доступен синхронно')

console.log('\nWEBGPU PROBE OK')
