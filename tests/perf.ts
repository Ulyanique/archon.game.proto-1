import assert from 'node:assert/strict'
import * as THREE from 'three'
import { FrameMeter } from '../src/engine/perf/meter'
import { reportText } from '../src/engine/perf/store'
import { prewarmScene, warmGroup } from '../src/engine/render-pipeline/prewarm'
import { LightBudget } from '../src/engine/world/light-budget'

const meter = new FrameMeter(200)
assert.equal(meter.stats().fps, 0, 'без кадров нет выдуманных цифр')
for (let i = 0; i < 199; i++) meter.add(10)
meter.add(110)
const stats = meter.stats()
assert.equal(stats.worst, 110)
assert.ok(stats.fps > 90 && stats.low < 20, 'один рывок почти не меняет среднее, но виден в 1 % и худшем кадре')
for (let i = 0; i < 200; i++) meter.add(5)
assert.equal(meter.stats().worst, 5, 'старые кадры уходят')
meter.add(NaN); meter.add(-1); meter.add(60000)
assert.equal(meter.stats().worst, 5, 'сон вкладки не портит замер')
assert.match(reportText({ gpu: 'x', quality: 'высокое', size: '1×1', fps: 60, low: 50, worst: 20, gpuMs: null, calls: 1, triangles: 1, shaders: 1, lateShaders: 0, date: '' }), /нет данных/)
console.log('ok   замер кадра: среднее, 1 %, худший кадр')

const scene = new THREE.Scene(), pool = Array.from({ length: 12 }, () => new THREE.PointLight('#fff', 0))
scene.add(...pool)
const budget = new LightBudget(scene, pool)
budget.setActive(8)
const active = () => { let n = 0; const camera = new THREE.PerspectiveCamera(); scene.traverseVisible((o) => { if ((o as THREE.PointLight).isPointLight && o.layers.test(camera.layers)) n++ }); return n }
const before = active()
const room = new THREE.Group()
const fixtures = Array.from({ length: 30 }, (_, i) => { const light = new THREE.PointLight('#ffd39a', 7, 9, 2); light.position.set(i * 3, 2, 0); room.add(light); return light })
budget.adopt(room)
scene.add(room)
const eye = new THREE.Vector3(0, 1.6, 0)
budget.settle(eye)
assert.equal(active(), before, '30 светильников не меняют число источников, значит шейдеры не пересобираются')
const lit = () => pool.filter((light) => light.intensity > 1)
assert.equal(lit().length, 8)
assert.ok(lit().every((light) => light.position.x < 24), 'светят ближайшие')
eye.x = 87
for (let i = 0; i < 90; i++) budget.update(1 / 60, eye)
assert.ok(lit().length === 8 && lit().every((light) => light.position.x > 60), 'пул идёт за игроком')
fixtures.forEach((light) => { light.visible = false })
for (let i = 0; i < 90; i++) budget.update(1 / 60, eye)
assert.ok(pool.every((light, i) => !budget.holds(i) || light.intensity < 0.1), 'выключенный светильник не светит')
fixtures.forEach((light) => { light.visible = true })
budget.settle(eye, 0.5)
for (let i = 0; i < 60; i++) budget.update(1 / 60, eye, 0.5)
assert.equal(pool.filter((_, i) => budget.holds(i)).length, 4, 'на улице половина пула остаётся фонарям')
scene.remove(room)
for (let i = 0; i < 200; i++) budget.update(1 / 60, eye)
assert.equal(budget.sources, 0, 'выгруженное место не держит ссылки')
console.log('ok   пул света: постоянное число источников, ближайшие, выключение, выгрузка')

const material = new THREE.MeshStandardMaterial({ vertexColors: true })
const warm = warmGroup([material, material, new THREE.PointsMaterial(), new THREE.LineBasicMaterial()])
assert.equal(warm.group.children.length, 3, 'один материал — одна сборка')
assert.ok((warm.group.children[0] as THREE.Mesh).geometry.hasAttribute('color'))
const calls: unknown[] = []
const hdr = new THREE.WebGLRenderTarget(1, 1)
let target: THREE.WebGLRenderTarget | null = null
const fake = { getRenderTarget: () => target, setRenderTarget: (next: THREE.WebGLRenderTarget | null) => { target = next }, compileAsync: async () => { calls.push(target) } }
await prewarmScene(fake, warm.group, new THREE.PerspectiveCamera(), scene, hdr)
assert.deepEqual(calls, [hdr], 'сборка идёт с целью настоящего кадра')
assert.equal(target, null, 'цель рисования возвращается')
await prewarmScene({ ...fake, compileAsync: () => Promise.reject(new Error('нет памяти')) }, warm.group, new THREE.PerspectiveCamera(), scene, null)
await prewarmScene(undefined, warm.group, new THREE.PerspectiveCamera(), scene, null)
warm.dispose()
console.log('ok   прогрев шейдеров: одна сборка на материал, ошибка не мешает игре')
