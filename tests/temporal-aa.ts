import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  TAAU_FLAG,
  TAAU_SCALE,
  TAAU_STORAGE_KEY,
  TemporalAAResolvePass,
  halton,
  jitterOffset,
  taauEnabled,
  taauFlagEnabled,
} from '../src/engine/render-pipeline/temporal-aa'
import { WorldRenderPipeline } from '../src/engine/render-pipeline/pipeline'

// Флаг: по умолчанию включён только на ультра; параметр важнее хранилища, хранилище важнее профиля.
assert.equal(TAAU_FLAG, 'taau')
assert.equal(taauEnabled('?taau=1', null, 'high'), true)
assert.equal(taauEnabled('?taau=0', '1', 'ultra'), false)
assert.equal(taauEnabled('?taau=1', '0', 'ultra'), true)
assert.equal(taauEnabled('', '1', 'high'), true)
assert.equal(taauEnabled('', '0', 'ultra'), false)
assert.equal(taauEnabled('', null, 'ultra'), true)
assert.equal(taauEnabled('', null, 'high'), false)
assert.equal(taauEnabled('', null, 'medium'), false)
assert.equal(taauEnabled('', null, 'low'), false)
assert.equal(TAAU_SCALE, 0.75)

// taauFlagEnabled читает глобалёты так же, как TAO/CSM в init.
{
  const g = globalThis as { location?: unknown; localStorage?: unknown }
  g.location = { search: '?taau=1' }
  g.localStorage = { getItem: () => null }
  assert.equal(taauFlagEnabled('high'), true)
  g.location = { search: '' }
  g.localStorage = { getItem: (key: string) => (key === TAAU_STORAGE_KEY ? '1' : null) }
  assert.equal(taauFlagEnabled('high'), true)
  g.localStorage = { getItem: () => null }
  assert.equal(taauFlagEnabled('high'), false)
  assert.equal(taauFlagEnabled('ultra'), true)
  delete g.location
  delete g.localStorage
}

// Halton: известные значения и диапазон джиттера.
assert.equal(halton(0, 2), 0.5)
assert.equal(halton(1, 2), 0.25)
assert.equal(halton(2, 2), 0.75)
assert.equal(halton(3, 2), 0.125)
assert.ok(Math.abs(halton(0, 3) - 1 / 3) < 1e-12)
assert.ok(Math.abs(halton(1, 3) - 2 / 3) < 1e-12)
assert.ok(Math.abs(halton(2, 3) - 1 / 9) < 1e-12)
for (let frame = 0; frame < 64; frame++) {
  const [jx, jy] = jitterOffset(frame)
  assert.ok(jx >= -0.5 && jx < 0.5 && jy >= -0.5 && jy < 0.5, `джиттер в полупикселе: ${frame}`)
}

// Жизненный цикл истории: дисплейный размер задаёт пайплайн, composer-setSize проходу не вредит.
{
  const camera = new THREE.PerspectiveCamera(75, 1.6, 0.08, 6500)
  const pass = new TemporalAAResolvePass(camera)
  assert.equal(pass.needsSwap, false, 'проход последний: рендерит на экран без обмена буферами')
  assert.equal(pass.frame, 0)
  pass.setDisplaySize(320, 200)
  const texel = pass.accumulateMaterial.uniforms.uTexel!.value as THREE.Vector2
  assert.equal(texel.x, 1 / 320)
  assert.equal(texel.y, 1 / 200)
  pass.setSize(240, 150)
  assert.equal(texel.x, 1 / 320, 'setSize композитора не трогает дисплейную историю')
  pass.setDisplaySize(320, 200)
  pass.setDisplaySize(0, 0)
  assert.equal(texel.x, 1)
  assert.equal(texel.y, 1)
  pass.dispose()
  pass.dispose()
}

// Пайплайн с флагом: цепочка в TAAU_SCALE, последним — временное разрешение; без флага — прежний путь со SMAA.
{
  const renderer = {
    extensions: { has: () => true },
    capabilities: { maxSamples: 2 },
    getPixelRatio: () => 1,
    render: () => {},
  } as unknown as THREE.WebGLRenderer
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(75, 1.6, 0.08, 6500)
  const g = globalThis as { location?: unknown }
  g.location = { search: '?taau=1' }
  const flagged = new WorldRenderPipeline(renderer, scene, camera)
  flagged.resize(800, 600, 1)
  flagged.configure('high')
  const names = flagged.composer!.passes.map((p) => p.constructor.name)
  assert.deepEqual(names, ['RenderPass', 'ContactAOPass', 'FinishPass', 'TemporalAAResolvePass'])
  assert.equal(flagged.composer!.renderTarget1.width, 600, 'beauty в 0.75 от ширины')
  assert.equal(flagged.composer!.renderTarget1.height, 450)
  flagged.dispose()
  delete g.location
  const plain = new WorldRenderPipeline(renderer, scene, camera)
  plain.resize(800, 600, 1)
  plain.configure('high')
  assert.deepEqual(
    plain.composer!.passes.map((p) => p.constructor.name),
    ['RenderPass', 'ContactAOPass', 'FinishPass', 'SMAAPass'],
  )
  assert.equal(plain.composer!.renderTarget1.width, 800)
  plain.dispose()
  // Ультра без флага: TAAU по умолчанию; явный ?taau=0 возвращает SMAA.
  const ultra = new WorldRenderPipeline(renderer, scene, camera)
  ultra.resize(800, 600, 1)
  ultra.configure('ultra')
  assert.deepEqual(
    ultra.composer!.passes.map((p) => p.constructor.name),
    ['RenderPass', 'ContactAOPass', 'FinishPass', 'TemporalAAResolvePass'],
  )
  assert.equal(ultra.composer!.renderTarget1.width, 600)
  ultra.dispose()
  g.location = { search: '?taau=0' }
  const ultraOff = new WorldRenderPipeline(renderer, scene, camera)
  ultraOff.resize(800, 600, 1)
  ultraOff.configure('ultra')
  assert.equal(ultraOff.composer!.passes.at(-1)!.constructor.name, 'SMAAPass')
  assert.equal(ultraOff.composer!.renderTarget1.width, 800)
  ultraOff.dispose()
  delete g.location
}

console.log('TEMPORAL AA OK')
