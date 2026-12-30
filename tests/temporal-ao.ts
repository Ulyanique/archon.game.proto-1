import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { TAO_FLAG, TAO_STORAGE_KEY, TemporalAO, taoEnabled, temporalAOEnabled } from '../src/engine/render-pipeline/temporal-ao'
import { ContactAOPass } from '../src/engine/render-pipeline/contact-ao'
import { WorldRenderPipeline } from '../src/engine/render-pipeline/pipeline'

// Флаг: параметр важнее хранилища; без явного '0' аккумуляция включена по умолчанию.
assert.equal(TAO_FLAG, 'tao')
assert.equal(taoEnabled('?tao=1', null), true)
assert.equal(taoEnabled('?tao=0', null), false)
assert.equal(taoEnabled('?tao=0', '1'), false)
assert.equal(taoEnabled('?tao=1', '0'), true)
assert.equal(taoEnabled('?other=1', '1'), true)
assert.equal(taoEnabled('', '0'), false)
assert.equal(taoEnabled('', null), true)

// temporalAOEnabled читает глобалёты так же, как CSM в init.
{
  const g = globalThis as { location?: unknown; localStorage?: unknown }
  g.location = { search: '?tao=1' }
  g.localStorage = { getItem: () => null }
  assert.equal(temporalAOEnabled(), true)
  g.location = { search: '' }
  g.localStorage = { getItem: (key: string) => (key === TAO_STORAGE_KEY ? '1' : null) }
  assert.equal(temporalAOEnabled(), true)
  g.localStorage = { getItem: () => null }
  assert.equal(temporalAOEnabled(), true)
  g.localStorage = { getItem: (key: string) => (key === TAO_STORAGE_KEY ? '0' : null) }
  assert.equal(temporalAOEnabled(), false)
  delete g.location
  delete g.localStorage
}

// Жизненный цикл истории: размер и тексель совпадают с разрешением AO, dispose не падает.
{
  const history = new TemporalAO()
  history.setSize(320, 200)
  const texel = history.material.uniforms.uTexel!.value as THREE.Vector2
  assert.equal(texel.x, 1 / 320)
  assert.equal(texel.y, 1 / 200)
  history.setSize(0, 0)
  assert.equal(texel.x, 1)
  history.dispose()
}

// ContactAOPass: без флага истории нет, с флагом — есть, размер пробрасывается в AO-разрешении.
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(75, 1.6, 0.08, 6500)
{
  const plain = new ContactAOPass(scene, camera, 0.75)
  assert.equal(plain.temporalAO, undefined)
  plain.dispose()
}
{
  const temporal = new ContactAOPass(scene, camera, 0.75, true)
  assert.ok(temporal.temporalAO)
  temporal.setSize(1024, 640)
  assert.equal(temporal.width, 768)
  const texel = temporal.temporalAO!.material.uniforms.uTexel!.value as THREE.Vector2
  assert.equal(texel.x, 1 / 768)
  assert.equal(texel.y, 1 / 480)
  temporal.dispose()
}

// Пайплайн: аккумуляция включена по умолчанию; `?tao=0` возвращает прежний путь.
{
  const renderer = {
    extensions: { has: () => true },
    capabilities: { maxSamples: 2 },
    getPixelRatio: () => 1,
    render: () => {},
  } as unknown as THREE.WebGLRenderer
  const g = globalThis as { location?: unknown }
  g.location = { search: '?tao=1' }
  const flagged = new WorldRenderPipeline(renderer, scene, camera)
  flagged.resize(800, 600, 1)
  flagged.configure('high')
  assert.ok(flagged.ao?.temporalAO, 'при ?tao=1 пайплайн включает аккумуляцию AO')
  flagged.dispose()
  delete g.location
  const plain = new WorldRenderPipeline(renderer, scene, camera)
  plain.resize(800, 600, 1)
  plain.configure('high')
  assert.ok(plain.ao?.temporalAO, 'без флага аккумуляция включена по умолчанию')
  plain.dispose()
  g.location = { search: '?tao=0' }
  const off = new WorldRenderPipeline(renderer, scene, camera)
  off.resize(800, 600, 1)
  off.configure('high')
  assert.equal(off.ao?.temporalAO, undefined, 'при ?tao=0 история не создаётся')
  off.dispose()
  delete g.location
}

console.log('TEMPORAL AO OK')
