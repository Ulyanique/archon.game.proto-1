import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import * as THREE from 'three'
import { validateGraph } from '../src/engine/graph/validate'
import { LogicRuntime, type LogicHost } from '../src/engine/logic/vm'
import { LOGIC_REGISTRY } from '../src/engine/logic/nodes'
import { faceNormal } from '../src/engine/mesh/poly-mesh'
import { boxMesh } from '../src/engine/mesh/primitives'
import { isClosed, signedVolume } from '../src/engine/mesh/operations'
import { pushFace } from '../src/engine/mesh/push'
import { createScene, DEFAULT_WATER, SCENE_EXAMPLES, SCENE_TEMPLATES } from '../src/engine/scene/create'
import { tuneLampShadow } from '../src/engine/scene/lamp-shadow'
import { sceneProblem } from '../src/engine/scene/validate'
import type { SceneDocument } from '../src/engine/scene/types'
import { SceneView } from '../src/engine/scene/view'
import { wallMesh } from '../src/engine/scene/wall-mesh'
import { DEFAULT_PROJECT, projectProblem } from '../src/project/types'
import { evaluateNumber } from '../src/studio/ui/number'

// Шаблоны: проходят границу проверки, выдерживают запись в файл, все графы исправны.
for (const id of [...SCENE_TEMPLATES.map((item) => item.id), ...SCENE_EXAMPLES.map((item) => `example:${item.id}` as const)]) {
  const scene = createScene('test', 'Тест', id)
  assert.equal(sceneProblem(scene), null, id)
  const restored = JSON.parse(JSON.stringify(scene)) as SceneDocument
  assert.ok(isDeepStrictEqual(restored, scene), `${id}: файл теряет данные`)
  for (const graph of [scene.logic, ...scene.objects.map((item) => item.logic)]) if (graph) assert.deepEqual(validateGraph(graph, LOGIC_REGISTRY), [], `${id}: логика`)
  assert.ok(scene.objects.some((item) => item.kind === 'spawn'))
}

assert.throws(() => createScene('test', 'Тест', 'example:none'), /Нет примера/)
assert.equal(new Set(SCENE_EXAMPLES.map((item) => item.id)).size, SCENE_EXAMPLES.length)

// Граница отвергает опасные документы.
const broken = (change: (scene: SceneDocument) => void) => { const scene = structuredClone(createScene('test', 'Тест', 'room')); change(scene); return sceneProblem(scene) }
assert.match(broken((scene) => { scene.objects[1].position[0] = NaN })!, /положение/)
assert.match(broken((scene) => { delete scene.meshes.floor })!, /сетка не найдена/)
assert.match(broken((scene) => { scene.objects[1].id = scene.objects[2].id })!, /повторяются/)
assert.match(broken((scene) => { scene.objects[1].parent = scene.objects[2].id; scene.objects[2].parent = scene.objects[1].id })!, /вложена/)
assert.match(broken((scene) => { (scene as { version: number }).version = 9 })!, /не поддерживается/)

// Вода необязательна, но если есть — проверяется целиком.
assert.equal(broken((scene) => { scene.look.water = { ...DEFAULT_WATER } }), null)
assert.match(broken((scene) => { scene.look.water = { ...DEFAULT_WATER, level: Infinity } })!, /воды/)
assert.match(broken((scene) => { scene.look.water = { ...DEFAULT_WATER, deep: 'red' } })!, /воды/)

// Стена с проёмами остаётся замкнутой: иначе свет и коллизии проходят насквозь.
const solid = wallMesh({ length: 4, height: 3, thickness: 0.2, openings: [] })
assert.ok(isClosed(solid)); assert.ok(Math.abs(signedVolume(solid) - 2.4) < 1e-6)
const holed = wallMesh({ length: 4, height: 3, thickness: 0.2, openings: [{ id: 'a', kind: 'hole', x: 1, y: 1, width: 1, height: 1 }, { id: 'b', kind: 'hole', x: 3, y: 0, width: 5, height: 2 }] })
assert.ok(isClosed(holed)); assert.ok(Math.abs(signedVolume(holed) - (2.4 - 0.2 - 0.4)) < 1e-6, 'проём за краем обрезается')

// «Тяни-толкай»: прямая грань сдвигается без новых рёбер, с Ctrl растёт новый объём.
const cube = boxMesh(1, 1, 1), top = cube.f.findIndex((_, face) => faceNormal(cube, face)[1] > 0.9)
const moved = pushFace(cube, top, 0.5).mesh, grown = pushFace(cube, top, 0.5, true).mesh
assert.equal(moved.f.length, 6); assert.ok(Math.abs(signedVolume(moved) - 1.5) < 1e-6)
assert.equal(grown.f.length, 10); assert.ok(isClosed(grown)); assert.ok(Math.abs(signedVolume(grown) - 1.5) < 1e-6)

// Представление меняет только изменившееся.
const view = new SceneView({ baker: null, loadModel: () => Promise.reject(new Error('нет моделей')) })
const outpost = createScene('test', 'Тест', 'outpost')
view.sync(outpost)
assert.equal(view.objects.size, outpost.objects.length); assert.equal(view.errors.size, 0)
const table = view.objects.get('table')!.mesh, floor = view.objects.get('floor')!.root, stones = [1, 2].map((index) => view.objects.get(`rock-${index}`)!.mesh!.geometry)
assert.equal(stones[0], stones[1], 'копии делят геометрию')
view.sync({ ...outpost, objects: outpost.objects.map((item) => (item.id === 'house' ? { ...item, position: [10, 0, 0] as [number, number, number] } : item)) })
assert.equal(view.objects.get('table')!.mesh, table, 'сдвиг группы не перестраивает вложенное')
assert.ok(floor.getWorldPosition(new THREE.Vector3()).x > 9.9, 'дети движутся с группой')
view.sync({ ...outpost, objects: outpost.objects.filter((item) => item.id !== 'table') })
assert.ok(!view.objects.has('table'))
view.dispose(); assert.equal(view.root.children.length, 0)

// Повторы в игре рисуются одним вызовом.
const batched = new SceneView({ baker: null, loadModel: () => Promise.reject(new Error('')), batch: (item) => item.body !== 'dynamic' && !item.logic })
batched.sync(outpost); assert.ok(batched.batchCount >= 2, `групп: ${batched.batchCount}`); batched.dispose()

// Запас тени лампы на 4 м меньше сантиметра-двух, а не полметра.
const lamp = new THREE.PointLight('#fff', 1, 12); tuneLampShadow(lamp)
const { near } = lamp.shadow.camera, slope = near / 4 ** 2
assert.ok(-lamp.shadow.bias / slope < 0.02, 'свет не просачивается под стену')

// Дверь и рубильник заставы: настоящие графы на поддельном мире.
const calls: string[] = [], silent = new Proxy({}, { get: (_, name) => (...args: unknown[]) => { calls.push(`${String(name)}:${JSON.stringify(args)}`); return name === 'playerPosition' || name === 'objectPosition' ? [0, 0, 100] : false } }) as LogicHost
const logic = new LogicRuntime(silent)
logic.add(outpost.logic, null)
for (const item of outpost.objects) if (item.logic) logic.add(item.logic, item.id)
const press = (id: string) => { calls.length = 0; logic.usePrompts().find((item) => item.objectId === id)!.run(); for (let i = 0; i < 5; i++) logic.update(0.016) }
press('door'); assert.ok(calls.some((call) => call.startsWith('moveObject') && call.includes('-1.2')), 'дверь открывается')
press('door'); assert.ok(calls.some((call) => call.startsWith('moveObject') && call.includes('[0,0,0]')), 'дверь закрывается')
press('generator-body'); assert.ok(calls.some((call) => call.startsWith('setLight') && call.includes('"lamp",0')), 'сигнал рубильника гасит лампу другого объекта')
assert.deepEqual(logic.errors, [])

assert.equal(projectProblem(DEFAULT_PROJECT), null)
assert.match(projectProblem({ ...DEFAULT_PROJECT, menu: { ...DEFAULT_PROJECT.menu, items: DEFAULT_PROJECT.menu.items.map((item) => ({ ...item, visible: false })) } })!, /Новая игра/)
for (const [source, value] of [['2.4/2+0,1', 1.3], ['=(1+2)*-3', -9], ['1e2', 100], ['2*', null], ['alert(1)', null], ['1/0', null], ['', null]] as const) assert.equal(evaluateNumber(source), value, source)
console.log(`STUDIO SCENE OK: ${SCENE_TEMPLATES.length} шаблона, проверка, стены, тяни-толкай, вид, тени, логика`)
