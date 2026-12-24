import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { EYE, adaptEye, eyeTarget, resetEye, updateEye } from '../src/engine/light/eye'
import { playerLight, resetLight } from '../src/engine/light/state'
import { foliageMaterial } from '../src/engine/materials/foliage'
import { GLOW_LEVELS } from '../src/engine/render-pipeline/finish'
import { airAmount } from '../src/engine/shaders/air'
import { surfaceDetail } from '../src/engine/shaders/surface-detail'
import { tileCells } from '../src/engine/textures/lattice'
import { reliefPixels, type Relief } from '../src/engine/textures/relief'
import { clearFog, clearHaze } from '../src/engine/world/air-density'
import { rockGap } from '../src/engine/world/chunk-build/rock'
import { FAR_EDGE, FarTerrain, ringRadius } from '../src/engine/world/far-terrain'
import { LightBudget } from '../src/engine/world/light-budget'
import { lampPriority } from '../src/engine/world/lighting'
import { updateWindowGlow, windowGlowFor, windowGlowGeometry, windowGlowMats } from '../src/engine/world/window-glow'

// ── воздух ──
const clear = (distance: number, eye = 0, rise = 0) => airAmount(distance, clearFog(), clearHaze(), eye, rise)
assert.ok(clear(50) < 0.06, 'вблизи воздух прозрачен')
assert.ok(clear(1000) > 0.4 && clear(1000) < 0.8, 'за километр земля ещё читается')
assert.ok(clear(FAR_EDGE) > 0.98, 'край дальней сетки растворён в воздухе')
assert.ok(clear(1000, 300) < clear(1000), 'с высоты видно дальше')
assert.ok(clear(1000, 0, 400) < clear(1000), 'вершина горы яснее подножия')
assert.ok(airAmount(300, clearFog(1), clearHaze(1)) > clear(300) * 2, 'буря закрывает даль')
assert.ok(Math.abs(airAmount(500, 0, 0.001, 0, 1e-6) - airAmount(500, 0, 0.001, 0, 0)) < 1e-6, 'горизонтальный луч без деления на ноль')

// ── дальний рельеф ──
assert.equal(ringRadius(0, 200), 200)
assert.ok(Math.abs(ringRadius(45, 200) - FAR_EDGE) < 1e-6)
const root = new THREE.Group(), far = new FarTerrain(root), mesh = root.children[0] as THREE.Mesh
assert.equal(mesh.visible, false, 'пустая сетка не рисуется')
far.update(0, 0, 4, 0)
assert.equal(far.ready, false, 'сетка строится частями, а не одним рывком')
for (let i = 0; i < 400 && !far.ready; i++) far.update(0, 0, 4, 5)
assert.ok(far.ready && mesh.visible)
assert.ok((mesh.geometry.attributes.position!.array as Float32Array).every(Number.isFinite))
far.hide(); assert.equal(mesh.visible, false)
far.dispose(); assert.equal(root.children.length, 0)

// ── карты рельефа ──
for (const kind of ['soil', 'clay', 'rock', 'plaster'] as Relief[]) {
  const size = 128, data = reliefPixels(kind, size)
  let inside = 0, seam = 0
  for (let y = 0; y < size; y++) {
    seam += Math.abs(data[(y * size + size - 1) * 4 + 2]! - data[y * size * 4 + 2]!)
    inside += Math.abs(data[(y * size + 63) * 4 + 2]! - data[(y * size + 64) * 4 + 2]!)
  }
  assert.ok(seam < inside * 2.5 + size * 3, `${kind}: плитка без шва`)
  assert.deepEqual(data.slice(0, 64), reliefPixels(kind, size).slice(0, 64), `${kind}: рисунок не зависит от запуска`)
}
const cells = tileCells(96, 6, 88, 0.95)
assert.ok(cells.edge.every((value, i) => value >= 0 && value <= cells.second[i]! + 1e-6), 'расстояние до границы ячейки не отрицательно')
assert.ok(cells.edge.some((value) => value < 0.03) && cells.edge.some((value) => value > 0.25))

// ── материалы ──
const wall = surfaceDetail(new THREE.MeshStandardMaterial({ color: '#888888' }), { relief: 'plaster', tile: 2, bump: 1 }), copy = wall.clone()
assert.equal(copy.customProgramCacheKey(), wall.customProgramCacheKey(), 'перекрашенная копия сохраняет рельеф')
copy.color.set('#ff0000'); assert.equal(wall.color.getHexString(), '888888', 'цвет у копии свой')
assert.ok(foliageMaterial('#a89e78') instanceof THREE.MeshStandardMaterial, 'трава освещается, а не светится')

// ── валун на склоне ──
assert.ok(rockGap(0, 0.4, 0, 2, () => 0) > 0.39 && rockGap(0, 0.4, 0, 2, () => 0) < 0.41, 'на ровном месте только высота центра')
assert.ok(rockGap(0, 0.4, 0, 2, (x) => x * 0.6) > 1.3, 'на склоне подножие тянется вниз')
assert.equal(rockGap(NaN, 0, 0, 2), 0)

// ── окна ──
const kinds = new Set<string>()
for (let i = 0; i < 80; i++) kinds.add(windowGlowFor(i * 3.1, 1.7, i * 1.7)?.name ?? 'dark')
assert.equal(kinds.size, 4, 'горят по-разному, часть окон тёмная')
assert.equal(windowGlowFor(4, 1.7, 9), windowGlowFor(4, 1.7, 9), 'окно не меняется после перезагрузки чанка')
updateWindowGlow(0, 1, 1); assert.ok(windowGlowMats.every((m) => !m.visible), 'днём окна не горят')
updateWindowGlow(1, 0, 1); assert.ok(windowGlowMats.every((m) => !m.visible), 'без тока окна не горят')
updateWindowGlow(1, 0.35, 1); assert.ok(windowGlowMats.every((m) => m.visible && m.color.r > 0.2))
const pane = windowGlowGeometry(); assert.ok(pane.attributes.normal!.getZ(0) > 0.99, 'свет виден только снаружи'); pane.dispose()

// ── лампы: этажи и улица ──
const scene = new THREE.Scene(), pool = [new THREE.PointLight()], budget = new LightBudget(scene, pool), bulb = new THREE.PointLight('#fff', 40, 12)
bulb.position.set(0, -9, 0); scene.add(bulb, pool[0]!); scene.updateMatrixWorld(true)
budget.setActive(1); budget.adopt(bulb)
for (let i = 0; i < 20; i++) budget.update(0.1, new THREE.Vector3(0, 1.7, 0), 1)
assert.equal(budget.holds(0), false, 'лампа подвала не отбирает ячейку у улицы')
bulb.position.y = 2.5; scene.updateMatrixWorld(true)
for (let i = 0; i < 20; i++) budget.update(0.1, new THREE.Vector3(0, 1.7, 0), 1)
assert.equal(budget.holds(0), true)
const lamp = { x: 0, y: 3, z: 0, kind: 'hub' as const, d: 10 }
assert.ok(lampPriority({ ...lamp, indoor: true }, false) > lampPriority({ ...lamp, d: 30 }, false), 'с улицы фонарь важнее лампы за стеной')

// ── привыкание глаза ──
assert.ok(Math.abs(eyeTarget(1) - EYE.bright) < 1e-9 && Math.abs(eyeTarget(0) - EYE.dark) < 1e-9)
assert.equal(adaptEye(1.4, 0.5, -1), 1.4, 'шаг назад во времени ничего не меняет')
assert.ok(EYE.dark - adaptEye(EYE.bright, 0, 1) > adaptEye(EYE.dark, 1, 1) - EYE.bright, 'к свету привыкает быстрее')
const camera = { toneMappingExposure: 1 }
resetLight(); resetEye(camera); updateEye(camera, 0.1)
assert.equal(camera.toneMappingExposure, EYE.base, 'пока свет не посчитан, экспозиция прежняя')
playerLight.level = 0; updateEye(camera, 0.016)
assert.equal(camera.toneMappingExposure, EYE.dark, 'после загрузки глаз уже привык')
playerLight.level = 1; updateEye(camera, 0.1)
assert.ok(camera.toneMappingExposure < EYE.dark && camera.toneMappingExposure > EYE.bright, 'дальше — плавно')
resetEye(camera); assert.equal(camera.toneMappingExposure, EYE.base); resetLight()
assert.ok(GLOW_LEVELS.medium >= 2 && GLOW_LEVELS.high >= GLOW_LEVELS.medium)
console.log('LOOK OK: воздух, даль, рельеф, материалы, валуны, окна, лампы, экспозиция')
