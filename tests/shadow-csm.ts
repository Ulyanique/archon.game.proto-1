import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  CsmSun,
  activateCsm,
  activeCsmSun,
  csmEnabled,
  setupCsmMaterial,
  setupCsmOnScene,
  type CsmDriver,
} from '../src/engine/shadow-csm'
import { surfaceDetail } from '../src/engine/shaders/surface-detail'
import { Atmosphere } from '../src/engine/world'

// ── флаг ──
assert.equal(csmEnabled('?csm=1', null), true)
assert.equal(csmEnabled('', '1'), true)
assert.equal(csmEnabled('?csm=1', '0'), true, 'адресная строка главнее хранилища')
assert.equal(csmEnabled('?csm=0', null), false)
assert.equal(csmEnabled('?other=1', null), false)
assert.equal(csmEnabled('', null), false)
console.log('ok   CSM флаг: ?csm=1 и archon.csm, выключен по умолчанию')

// ── без активации фабрики не трогают материалы ──
assert.equal(activeCsmSun(), null)
const idle = new THREE.MeshStandardMaterial()
assert.strictEqual(setupCsmMaterial(idle), idle)
assert.equal(idle.defines?.USE_CSM, undefined, 'без драйвера defines не появляются')
assert.equal(setupCsmOnScene(new THREE.Scene()), 0)
console.log('ok   CSM выключен: setupCsmMaterial и обход сцены — no-op')

// ── драйвер над настоящей сценой и камерой ──
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(75, 1.6, 0.08, 6500)
camera.position.set(10, 2, 20)
camera.lookAt(60, 1.5, -40)
camera.updateMatrixWorld()
const sun = new CsmSun(scene, camera, { shadowMapSize: 512 })
assert.equal(sun.lights.length, 4, 'четыре каскада по умолчанию')
for (const light of sun.lights) assert.ok(scene.children.includes(light) && scene.children.includes(light.target), 'свет и его цель в сцене')
sun.sync(new THREE.Color('#ffe6c4'), 3.7, new THREE.Vector3(0.3, -1, 0.2).normalize())
for (const light of sun.lights) {
  assert.equal(light.intensity, 3.7, 'все каскады несут полную силу солнца')
  assert.equal(light.color.getHexString(), 'ffe6c4')
}
sun.update()
for (const light of sun.lights) {
  assert.ok(light.position.toArray().every(Number.isFinite), 'позиция каскада конечна')
  assert.ok(light.shadow.normalBias > 0, 'normalBias выставлен от текселя каскада')
  const cam = light.shadow.camera as THREE.OrthographicCamera
  assert.ok(cam.right > cam.left && cam.top > cam.bottom, 'камера каскада раскрыта')
}
sun.setShadowSize(0)
assert.ok(sun.lights.every((l) => !l.castShadow), 'размер 0 выключает каскады')
sun.setShadowSize(1024)
assert.ok(sun.lights.every((l) => l.castShadow && l.shadow.mapSize.x === 1024), 'размер 1024 применён ко всем каскадам')
console.log('ok   CsmSun: светы в сцене, sync во все каскады, update без ошибок, размеры карт')

// ── композиция обработчиков: прежний не теряется, ключ программы различает ──
let prevCalls = 0
const prevHandler = () => { prevCalls++ }
const material = new THREE.MeshStandardMaterial()
material.onBeforeCompile = prevHandler as THREE.Material['onBeforeCompile']
material.customProgramCacheKey = () => 'detail-v1'
sun.setupMaterial(material)
assert.equal(material.defines?.USE_CSM, 1)
assert.equal(material.defines?.CSM_CASCADES, 4)
assert.equal(material.customProgramCacheKey(), 'detail-v1|csm4')
type ShaderArg = Parameters<THREE.Material['onBeforeCompile']>[0]
const fakeShader = { uniforms: {}, vertexShader: '', fragmentShader: '' } as unknown as ShaderArg
material.onBeforeCompile(fakeShader, null as unknown as THREE.WebGLRenderer)
assert.equal(prevCalls, 1, 'прежний обработчик вызван один раз')
assert.ok((fakeShader.uniforms as Record<string, { value: unknown }>).CSM_cascades, 'CSM добавил юниформы каскадов')
const composed = material.onBeforeCompile
sun.setupMaterial(material)
assert.strictEqual(material.onBeforeCompile, composed, 'повторная настройка не оборачивает второй раз')
material.onBeforeCompile(fakeShader, null as unknown as THREE.WebGLRenderer)
assert.equal(prevCalls, 2, 'идемпотентность: прежний обработчик по-прежнему один на компиляцию')
console.log('ok   композиция: детали поверхности + CSM, ключ detail-v1|csm4, идемпотентность')

// ── обход сцены добирает остальные материалы ──
const shared = new THREE.MeshStandardMaterial()
const lone = new THREE.MeshStandardMaterial()
const world = new THREE.Scene()
world.add(new THREE.Mesh(new THREE.BoxGeometry(), shared))
world.add(new THREE.Mesh(new THREE.BoxGeometry(), [shared, lone]))
activateCsm(sun)
assert.equal(setupCsmOnScene(world), 2, 'уникальные материалы настроены по одному разу')
assert.equal(setupCsmOnScene(world), 0, 'второй обход ничего нового не находит')
assert.equal(shared.defines?.USE_CSM, 1)
console.log('ok   setupScene: общие материалы не дублируются, повторный обход пуст')

// ── клон фабричного материала теряет onBeforeCompile: paving подключает CSM сам ──
const { pavingMaterial } = await import('../src/engine/paving')
assert.equal(pavingMaterial().defines?.USE_CSM, 1, 'клон castConcrete повторно подключён к CSM')
console.log('ok   paving: клон фабрики повторно подключает CSM')

// ── Atmosphere с драйвером: солнце не светит само, свет уходит каскадам ──
const calls = {
  sync: [] as { color: THREE.Color; intensity: number; dir: THREE.Vector3 }[],
  update: 0,
  sizes: [] as number[],
}
const driver: CsmDriver = {
  sync: (color, intensity, dir) => calls.sync.push({ color: color.clone(), intensity, dir: dir.clone() }),
  update: () => { calls.update++ },
  setShadowSize: (size) => { calls.sizes.push(size) },
}
const atmo = new Atmosphere(new THREE.Scene(), 1024)
assert.equal(atmo.csm, null)
atmo.attachCsm(driver)
assert.equal(atmo.sun.castShadow, false, 'солнце больше не кастит тень')
assert.equal(atmo.sun.visible, false, 'солнце исключено из света, иначе двойное освещение')
atmo.setShadow(2048)
assert.deepEqual(calls.sizes, [2048], 'размер уходит драйверу, а не единственной карте')
assert.equal(atmo.sun.shadow.mapSize.x, 1024, 'собственная карта солнца не тронута')
atmo.update(new THREE.Vector3(10, 1.7, 20), 12, 0, 1 / 60)
assert.equal(calls.sync.length, 1)
assert.equal(calls.update, 1)
assert.ok(Math.abs(calls.sync[0].intensity - atmo.sun.intensity) < 1e-9, 'каскадам отдана сила солнца')
assert.ok(Math.abs(calls.sync[0].dir.length() - 1) < 1e-6, 'направление единичное')
assert.ok(calls.sync[0].dir.y < 0, 'днём свет летит вниз')
console.log('ok   Atmosphere+CSM: солнце молчит, драйвер получает свет каждый кадр')

// ── фабрика surfaceDetail подключает материал при рождении ──
const detailed = surfaceDetail(new THREE.MeshStandardMaterial(), { relief: 'worn', tile: 1, bump: 0.5 })
assert.equal(detailed.defines?.USE_CSM, 1, 'surfaceDetail компонует CSM поверх своего обработчика')
assert.equal(detailed.customProgramCacheKey(), 'surface-detail-v3|csm4')
activateCsm(null)
const plain = surfaceDetail(new THREE.MeshStandardMaterial(), { relief: 'worn', tile: 1, bump: 0.5 })
assert.equal(plain.defines?.USE_CSM, undefined, 'после снятия активации фабрика снова no-op')
console.log('ok   surfaceDetail: подключение при рождении и честный no-op без CSM')

// ── dispose возвращает материалам прежнее поведение ──
sun.dispose()
assert.equal(material.onBeforeCompile as unknown, prevHandler, 'прежний обработчик восстановлен')
assert.equal(material.customProgramCacheKey(), 'detail-v1', 'прежний ключ программы восстановлен')
assert.equal(material.defines?.USE_CSM, undefined, 'CSM defines сняты')
assert.ok(sun.lights.every((l) => !scene.children.includes(l)), 'каскады убраны из сцены')
console.log('ok   dispose: обработчики и ключи восстановлены, светы убраны')

console.log('\nSHADOW CSM OK')
