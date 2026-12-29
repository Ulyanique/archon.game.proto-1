import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { WorldRenderPipeline, ContactAOPass, CONTACT_AO, contributesContactAO } from '../src/engine/render-pipeline'
import type { FinishPass } from '../src/engine/render-pipeline/finish'
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { shadowAnchor, shadowHalfSpanForSize, shadowTexelMeters } from '../src/engine/shadow-anchor'
import { applyAnisotropyToScene, qualityAnisotropy } from '../src/engine/textures/anisotropy'
import { Atmosphere } from '../src/engine/world'
import { Engine } from '../src/engine/engine'
import { X } from '../src/engine/ctx'
import { useGame } from '../src/game/store'

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(75, 1.6, .08, 6500)
let direct = 0
const renderer = {
  extensions: { has: () => true }, capabilities: { maxSamples: 2 },
  getPixelRatio: () => 1, render: () => { direct++ },
} as unknown as THREE.WebGLRenderer
// TAAU включён по умолчанию на ультра; структуру цепочки здесь проверяем без него (покрыт tests/temporal-aa.ts).
;(globalThis as { location?: unknown }).location = { search: '?taau=0' }
const pipeline = new WorldRenderPipeline(renderer, scene, camera)
pipeline.resize(1024, 640, 1)
pipeline.configure('low'); assert.equal(pipeline.composer, undefined); pipeline.render(.016); assert.equal(direct, 1)
for (const quality of ['medium', 'high', 'ultra'] as const) {
  pipeline.configure(quality)
  const composer: EffectComposer = pipeline.composer!, ao: ContactAOPass = pipeline.ao!, profile = CONTACT_AO[quality]
  assert.equal(pipeline.status, 'active')
  assert.deepEqual(composer.passes.map((p) => p.constructor.name), ['RenderPass', 'ContactAOPass', 'FinishPass', 'SMAAPass'])
  assert.equal(composer.renderTarget1.texture.type, THREE.HalfFloatType)
  assert.equal(composer.renderTarget1.texture.colorSpace, THREE.NoColorSpace)
  assert.equal(composer.renderTarget1.samples, 2, 'MSAA ограничен возможностями устройства')
  assert.equal(ao.width, Math.ceil(1024 * profile.scale)); assert.equal(ao.height, Math.ceil(640 * profile.scale))
  assert.equal(ao.gtaoMaterial.defines.SAMPLES, profile.samples)
  assert.equal(ao.gtaoMaterial.defines.SCREEN_SPACE_RADIUS, 0, 'радиус в метрах, не раздувающийся с расстоянием')
  assert.ok(ao.blendIntensity > 0 && ao.blendIntensity < .7)
  pipeline.configure(quality); assert.equal(pipeline.composer, composer, 'повторная настройка не пересоздаёт буферы')
  pipeline.resize(800, 600, 1.25)
  assert.equal(composer.renderTarget1.width, 1000); assert.equal(composer.renderTarget1.height, 750)
  assert.equal(ao.width, Math.ceil(1000 * profile.scale)); assert.equal(ao.height, Math.ceil(750 * profile.scale))
  pipeline.resize(0, 0, 0)
  assert.ok(ao.width >= 1 && ao.height >= 1, 'свёрнутое окно не создаёт нулевых AO-буферов')
  pipeline.resize(1024, 640, 1)
  const resources = [composer.renderTarget1, composer.renderTarget2, ao.gtaoRenderTarget, ao.pdRenderTarget,
    ao.gtaoNoiseTexture, ao.pdNoiseTexture, ao.normalMaterial, ao.gtaoMaterial, ao.blendMaterial,
    ao.copyMaterial, ao.depthRenderMaterial, ao.pdMaterial,
    ...(composer.passes[2] as FinishPass).glow.resources, (composer.passes[2] as FinishPass).material]
  let freed = 0
  resources.forEach((r) => r.addEventListener('dispose', () => freed++))
  pipeline.configure('low'); assert.equal(freed, resources.length, 'при понижении качества освобождаются также материалы GTAO и цепочка свечения')
  assert.equal(pipeline.ao, undefined); assert.equal(pipeline.composer, undefined)
}
pipeline.dispose(); pipeline.dispose(); pipeline.configure('medium'); assert.equal(pipeline.status, 'active'); pipeline.dispose()
const unsupportedRenderer = { ...renderer, extensions: { has: () => false } } as unknown as THREE.WebGLRenderer
const unsupported = new WorldRenderPipeline(unsupportedRenderer, scene, camera)
unsupported.configure('high'); assert.equal(unsupported.status, 'unsupported'); assert.equal(unsupported.composer, undefined)
unsupported.render(.016); assert.equal(direct, 2); unsupported.dispose()
console.log('ok   HDR: порядок проходов, 4 профиля, DPR/resize, бюджет samples, no-op настройки, освобождение, fallback без float extension')

const opaque = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())
const glass = new THREE.Mesh(opaque.geometry, new THREE.MeshStandardMaterial({ transparent: true, opacity: .3 }))
const opaqueMulti = new THREE.Mesh(opaque.geometry, [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()])
const mixedMulti = new THREE.Mesh(opaque.geometry, [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial({ transparent: true })])
const sky = new THREE.Mesh(opaque.geometry, new THREE.ShaderMaterial({ depthWrite: false }))
const decal = new THREE.Mesh(opaque.geometry, new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false }))
const excluded = opaque.clone(); excluded.userData.contactAO = false
const hidden = opaque.clone(); hidden.visible = false
const sprite = new THREE.Sprite(), points = new THREE.Points(), line = new THREE.Line()
const far = opaque.clone(); far.position.set(100, 0, 0)
const hugeFar = opaque.clone(); hugeFar.position.set(100, 0, 0); hugeFar.scale.setScalar(100)
scene.add(opaque, glass, sky, decal, excluded, hidden, sprite, points, line, far, hugeFar)
assert.ok(contributesContactAO(opaque) && contributesContactAO(opaqueMulti))
assert.ok(!contributesContactAO(mixedMulti), 'multi-material meshes exclude AO if any material is transparent')
for (const o of [glass, sky, decal, excluded, sprite]) assert.ok(!contributesContactAO(o))
// Вызов настоящего ContactAOPass, только внутренние GL draw заменены наблюдением.
// Временная история отключена флагом: её проходы требуют настоящего GL-рендерера.
;(globalThis as { location?: unknown }).location = { search: '?tao=0' }
pipeline.configure('medium')
const ao = pipeline.ao! as typeof pipeline.ao & { _renderOverride: () => void; _renderPass: () => void }
let sawGBuffer = false
// GTAOPass скрывает ещё и points/lines; нормальные меши должны остаться видимы.
ao!._renderOverride = () => {
  assert.ok(opaque.visible && hugeFar.visible && !far.visible && !glass.visible && !sky.visible && !decal.visible && !excluded.visible && !sprite.visible)
  assert.ok(!points.visible && !line.visible); assert.equal(hidden.visible, false); sawGBuffer = true
}
ao!._renderPass = () => {}
const rt = new THREE.WebGLRenderTarget(1, 1)
const drawRenderer = { shadowMap: { autoUpdate: true } } as THREE.WebGLRenderer
const hiddenScratch = (ao as unknown as { hiddenObjects: THREE.Object3D[] }).hiddenObjects
camera.updateMatrixWorld(); ao!.render(drawRenderer, rt, rt)
assert.ok(sawGBuffer && drawRenderer.shadowMap.autoUpdate)
assert.equal(hiddenScratch.length, 0, 'reused visibility scratch buffer is emptied after each pass')
assert.ok(glass.visible && sky.visible && decal.visible && excluded.visible && sprite.visible && far.visible && hugeFar.visible && !hidden.visible)
ao!._renderOverride = () => { throw new Error('test draw failure') }
assert.throws(() => ao!.render(drawRenderer, rt, rt), /test draw failure/)
assert.strictEqual((ao as unknown as { hiddenObjects: THREE.Object3D[] }).hiddenObjects, hiddenScratch, 'visibility scratch storage is reused')
assert.equal(hiddenScratch.length, 0)
assert.ok(glass.visible && excluded.visible && points.visible && line.visible && drawRenderer.shadowMap.autoUpdate, 'видимость и shadow state восстановлены даже после ошибки')
pipeline.dispose(); rt.dispose()
delete (globalThis as { location?: unknown }).location
console.log('ok   AO: небо/стекло/декали/FX не пишутся в g-buffer, видимость и shadow state восстанавливаются')

// Оружие рисуется после композиции мира, своим FOV и без world depth/AO.
const events: string[] = []
X.renderer = { autoClear: true, clearDepth: () => events.push('clearDepth'), render: (_: THREE.Scene, c: THREE.Camera) => {
  assert.equal(c, X.vmCam); assert.equal(X.renderer.autoClear, false); events.push('weapon')
} } as unknown as THREE.WebGLRenderer
X.scene = scene; X.camera = camera; X.vmCam = new THREE.PerspectiveCamera(54, 1.6, .01, 6)
X.vmCam.layers.disableAll(); X.vmCam.layers.enable(2)
assert.ok(!camera.layers.test(X.vmCam.layers))
new Engine().renderViewModel(); assert.deepEqual(events, ['clearDepth', 'weapon']); assert.equal(X.renderer.autoClear, true)
const waterBackground=new THREE.Color('#123e47');scene.background=waterBackground
X.renderer.render=(_scene:THREE.Scene)=>{assert.equal(_scene.background,null,'оружейный проход не очищает подводную сцену цветом фона')}
new Engine().renderViewModel();assert.equal(scene.background,waterBackground)
X.renderer.render=()=>{throw new Error('overlay draw failure')}
assert.throws(()=>new Engine().renderViewModel(),/overlay draw failure/)
assert.equal(scene.background,waterBackground);assert.equal(X.renderer.autoClear,true)
scene.background=null
console.log('ok   view-model: отдельный слой/камера, чистая глубина и восстановление autoClear')

const offset = new THREE.Vector3(80, 120, 45), dir = offset.clone().normalize()
const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize()
const up = new THREE.Vector3().crossVectors(dir, right).normalize()
for (const size of [1024, 2048, 4096]) {
  const span = shadowHalfSpanForSize(size)
  const texel = (span * 2) / size
  for (const pos of [new THREE.Vector3(), new THREE.Vector3(120.125, 6, -90.25), new THREE.Vector3(-800.3, -20, 1020.7)]) {
    const anchor = shadowAnchor(pos, offset, size, span, new THREE.Vector3())
    for (const axis of [right, up]) {
      const grid = anchor.dot(axis) / texel
      assert.ok(Math.abs(grid - Math.round(grid)) < 1e-8)
      assert.ok(Math.abs(anchor.dot(axis) - new THREE.Vector3(pos.x, 0, pos.z).dot(axis)) <= texel / 2 + 1e-8)
    }
  }
  // Микросдвиг у центра текселя не меняет проекцию света.
  const a = shadowAnchor(new THREE.Vector3(), offset, size, 70, new THREE.Vector3())
  const b = shadowAnchor(new THREE.Vector3(.00001, 0, .00001), offset, size, 70, new THREE.Vector3())
  assert.ok(Math.abs(a.dot(right) - b.dot(right)) < 1e-9 && Math.abs(a.dot(up) - b.dot(up)) < 1e-9)
}
const vertical = shadowAnchor(new THREE.Vector3(1, 2, 3), new THREE.Vector3(0, 1, 0), 1024, 70, new THREE.Vector3())
assert.ok(vertical.toArray().every(Number.isFinite))
const atmosphere = new Atmosphere(new THREE.Scene(), 1024)
atmosphere.update(new THREE.Vector3(10, 1.7, 20), 9.5, 0, 1)
const first = atmosphere.sun.position.clone().sub(atmosphere.sun.target.position)
atmosphere.update(new THREE.Vector3(10.2, 1.7, 20.1), 9.5, 0, 1)
assert.ok(atmosphere.sun.position.clone().sub(atmosphere.sun.target.position).distanceTo(first) < 1e-8, 'ходьба не меняет направление солнца')
console.log('ok   тени: привязка в плоскости света, ошибка ≤ половины текселя, отрицательные координаты и вертикальный свет')

// Глубина резкости встаёт перед FinishPass даже с SMAA последним; при blur=0 проход выгружается.
pipeline.configure('medium')
const passNames = () => pipeline.composer!.passes.map((p) => p.constructor.name)
pipeline.setFocus(12, 0.6)
assert.deepEqual(passNames(), ['RenderPass', 'ContactAOPass', 'FocusPass', 'FinishPass', 'SMAAPass'])
pipeline.setFocus(0, 0)
assert.deepEqual(passNames(), ['RenderPass', 'ContactAOPass', 'FinishPass', 'SMAAPass'])
pipeline.dispose()
console.log('ok   SMAA/фокус: SMAA последний после FinishPass, фокус — перед ним и выгружается при blur=0')

// Анизотропия по качеству: предел устройства, общая текстура считается один раз, повтор не трогает GPU.
const texA = new THREE.Texture(); texA.anisotropy = 4
const texB = new THREE.Texture(); texB.anisotropy = 16
const anisoScene = new THREE.Scene()
anisoScene.add(new THREE.Mesh(new THREE.BoxGeometry(), [
  new THREE.MeshStandardMaterial({ map: texA, normalMap: texA }),
  new THREE.MeshStandardMaterial({ map: texB }),
]))
assert.equal(applyAnisotropyToScene(anisoScene, qualityAnisotropy(16, 8)), 2)
assert.equal(texA.anisotropy, 8); assert.equal(texB.anisotropy, 8)
assert.equal(applyAnisotropyToScene(anisoScene, 8), 0, 'повторная установка не перезагружает текстуры')
assert.equal(qualityAnisotropy(0, 16), 1); assert.equal(qualityAnisotropy(64, 4), 4)
console.log('ok   анизотропия: предел устройства, уникальные текстуры, идемпотентность')

// Загруженная титульная иллюстрация не должна скрывать работающий WebGL-pass.
const oldRAF=globalThis.requestAnimationFrame, previousScreen=useGame.getState().screen
let backdropUpdates=0, backdropDraws=0
try {
  globalThis.requestAnimationFrame=(()=>0) as typeof requestAnimationFrame
  useGame.setState({screen:'title'})
  const titleEngine=new Engine();titleEngine.ready=true
  titleEngine.titleBg={update:()=>backdropUpdates++,scene,cam:camera} as any
  X.renderer={render:()=>backdropDraws++} as unknown as THREE.WebGLRenderer
  titleEngine.titleArtVisible=true;titleEngine.frame(16)
  assert.equal(backdropUpdates,0);assert.equal(backdropDraws,0)
  titleEngine.titleArtVisible=false;titleEngine.frame(32)
  assert.equal(backdropUpdates,1);assert.equal(backdropDraws,1)
} finally { globalThis.requestAnimationFrame=oldRAF;useGame.setState({screen:previousScreen}) }
console.log('ok   титул: нет скрытого WebGL-прохода под иллюстрацией, резервный фон при её отказе рисуется')
console.log('\nRENDER PIPELINE OK')

// После загрузки часы кадра сбрасываются через performance.now(), а метка кадра бывает чуть раньше.
{
  const raf = globalThis.requestAnimationFrame, state = useGame.getState(), before = { screen: state.screen, paused: state.paused }
  const steps: number[] = []
  try {
    globalThis.requestAnimationFrame = (() => 0) as typeof requestAnimationFrame
    useGame.setState({ screen: 'game', paused: true })
    const engine = new Engine()
    engine.ready = engine.running = true
    engine.weaponInput = (dt) => { steps.push(dt) }
    engine.render = () => {}
    X.renderer = {} as unknown as THREE.WebGLRenderer
    engine.last = engine.lastFrame = 1000
    engine.frame(960)
    engine.frame(976)
    assert.equal(steps.length, 2)
    assert.equal(steps[0], 0, 'отрицательный шаг заставлял оружие стрелять само')
    assert.ok(Math.abs(steps[1] - 0.016) < 1e-9)
  } finally { globalThis.requestAnimationFrame = raf; useGame.setState(before) }
  console.log('ok   кадр: метка раньше сброшенных часов не даёт отрицательного шага')
}
