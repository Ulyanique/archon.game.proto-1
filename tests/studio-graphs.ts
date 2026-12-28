import assert from 'node:assert/strict'
import { addNode, connect, duplicateNodes, removeNodes } from '../src/engine/graph/edit'
import { nearestPin, pinPoint } from '../src/studio/graph/layout'
import { hasGraphErrors, isGraphShape, pinsCompatible, validateGraph } from '../src/engine/graph/validate'
import { defaultGeometryGraph, evaluateGeometryGraph } from '../src/engine/geometry-graph/evaluate'
import { GEOMETRY_NODES, GEOMETRY_REGISTRY } from '../src/engine/geometry-graph/nodes'
import { compileMaterialGraph } from '../src/engine/material-graph/compile'
import { MATERIAL_NODES, MATERIAL_REGISTRY } from '../src/engine/material-graph/nodes'
import { buildGraph, defaultMaterialGraph, MATERIAL_PRESETS } from '../src/engine/material-graph/presets'
import { LOGIC_NODES, LOGIC_REGISTRY } from '../src/engine/logic/nodes'
import { LogicTrace } from '../src/engine/logic/trace'
import { LogicRuntime, defaultLogicGraph, type LogicHost } from '../src/engine/logic/vm'
import { isClosed, signedVolume } from '../src/engine/mesh/operations'
import type { Graph, GraphVec3, NodeDef } from '../src/engine/graph/types'

// ── Общее ядро ──
assert.ok(pinsCompatible('number', 'color') && pinsCompatible('color', 'number') && !pinsCompatible('mesh', 'number') && !pinsCompatible('exec', 'any'))
let graph: Graph = { version: 1, nodes: [], links: [] }
const a = addNode(graph, 'math.op', 0, 0); graph = a.graph
const b = addNode(graph, 'math.op', 100, 0); graph = b.graph
let linked = connect(graph, LOGIC_REGISTRY, { from: a.id, out: 'value', to: b.id, in: 'a' })
assert.equal(linked.error, null)
assert.match(connect(linked.graph, LOGIC_REGISTRY, { from: b.id, out: 'value', to: a.id, in: 'a' }).error!, /цикл/, 'цикл по данным отклоняется при соединении')
linked = connect(linked.graph, LOGIC_REGISTRY, { from: a.id, out: 'value', to: b.id, in: 'a' })
assert.equal(linked.graph.links.length, 1, 'повторное соединение вытесняет прежнее')
// ── притяжение провода ──
const near = (dx: number, dy: number, radius = 22) => {
  const spot = pinPoint(linked.graph, LOGIC_REGISTRY, b.id, 'in', 'b')!
  return nearestPin(linked.graph, LOGIC_REGISTRY, { node: a.id, side: 'out', pin: 'value' }, { x: spot.x + dx, y: spot.y + dy }, radius)
}
assert.equal(near(9, 5)?.pin, 'b', 'промах на несколько пикселей не страшен')
assert.equal(near(-60, 0), null, 'далёкий разъём не тянет')
assert.ok(near(-60, 0, 80), 'на мелком масштабе радиус в графе больше')
const back = pinPoint(linked.graph, LOGIC_REGISTRY, a.id, 'in', 'b')!
assert.equal(nearestPin(linked.graph, LOGIC_REGISTRY, { node: b.id, side: 'out', pin: 'value' }, back, 12), null, 'к разъёму, где получится цикл, не тянет')
const copied = duplicateNodes(linked.graph, new Set([a.id, b.id]), LOGIC_REGISTRY)
assert.equal(copied.graph.nodes.length, 4)
assert.equal(copied.graph.links.length, 2, 'внутренняя связь копируется')
assert.equal(new Set(copied.graph.nodes.map((node) => node.id)).size, 4)
assert.equal(removeNodes(copied.graph, new Set([a.id]), LOGIC_REGISTRY).links.length, 1)
assert.ok(isGraphShape(JSON.parse(JSON.stringify(copied.graph))) && !isGraphShape({ version: 2, nodes: [], links: [] }) && !isGraphShape({ version: 1, nodes: [{ id: 'x', type: 'y', x: NaN, y: 0 }], links: [] }))
for (const nodes of [GEOMETRY_NODES, MATERIAL_NODES, LOGIC_NODES] as (readonly NodeDef[])[]) for (const node of nodes) {
  assert.equal(new Set(node.inputs.map((pin) => pin.id)).size, node.inputs.length, `${node.type}: входы уникальны`)
  for (const field of node.fields ?? []) if (field.kind === 'select') assert.ok(field.options!.some(([value]) => value === field.value), `${node.type}.${field.id}`)
}

// ── Геометрия ──
const mesh = evaluateGeometryGraph(defaultGeometryGraph())
assert.ok(isClosed(mesh) && signedVolume(mesh) > 0.95 && signedVolume(mesh) < 1)
const shapes = GEOMETRY_NODES.filter((node) => node.category === 'Формы')
for (const shape of shapes) assert.ok(evaluateGeometryGraph(buildGraph({ s: [shape.type, 0, 0], o: ['output.mesh', 1, 0, { mesh: ['s', 'mesh'] }] })).f.length > 0, shape.type)
for (const node of GEOMETRY_NODES.filter((item) => item.inputs.some((pin) => pin.type === 'mesh') && !item.sink)) {
  const inputs = Object.fromEntries(node.inputs.filter((pin) => pin.type === 'mesh').map((pin, index) => [pin.id, [index ? 'c' : 's', 'mesh'] as [string, string]]))
  const result = evaluateGeometryGraph(buildGraph({ s: ['shape.box', 0, 0], c: ['shape.cylinder', 0, 1, { radius: 0.2, height: 2 }], n: [node.type, 1, 0, inputs], o: ['output.mesh', 2, 0, { mesh: ['n', 'mesh'] }] }))
  assert.ok(result.f.length > 0 && result.v.flat().every(Number.isFinite), `${node.type}: конечная геометрия`)
}
assert.equal(evaluateGeometryGraph(buildGraph({ n: ['value.number', 0, 1, { value: 5 }], s: ['shape.box', 0, 0], a: ['array.linear', 1, 0, { mesh: ['s', 'mesh'], count: ['n', 'value'] }], o: ['output.mesh', 2, 0, { mesh: ['a', 'mesh'] }] })).f.length, 30, 'число управляет массивом')
assert.throws(() => evaluateGeometryGraph({ version: 1, nodes: [], links: [] }), /нет узла/)
const noisy = () => evaluateGeometryGraph(buildGraph({ s: ['shape.sphere', 0, 0], n: ['edit.noise', 1, 0, { mesh: ['s', 'mesh'], amount: 0.3 }], o: ['output.mesh', 2, 0, { mesh: ['n', 'mesh'] }] }))
assert.deepEqual(noisy(), noisy(), 'шум детерминирован')

// ── Материалы ──
assert.ok(MATERIAL_PRESETS.length >= 16)
for (const preset of MATERIAL_PRESETS) {
  const issues = validateGraph(preset.graph, MATERIAL_REGISTRY)
  assert.deepEqual(issues, [], `${preset.id}: ${JSON.stringify(issues)}`)
  const compiled = compileMaterialGraph(preset.graph)
  assert.ok(!/undefined|NaN/.test(compiled.glsl), `${preset.id}: чистый GLSL`)
  const used = new Set(compiled.glsl.match(/u_v\d+_\w+/g))
  assert.deepEqual([...used].sort(), Object.keys(compiled.uniforms).sort(), `${preset.id}: uniform-ы совпадают`)
}
const base = defaultMaterialGraph()
const tuned: Graph = { ...base, nodes: base.nodes.map((node) => (node.type === 'pattern.noise' ? { ...node, values: { ...node.values, scale: 11 } } : node)) }
assert.equal(compileMaterialGraph(base).glsl, compileMaterialGraph(tuned).glsl, 'ползунок не меняет шейдер')
assert.notEqual(compileMaterialGraph(base).key, compileMaterialGraph(tuned).key, 'но меняет ключ карт')
for (const node of MATERIAL_NODES.filter((item) => !item.sink)) {
  const out = node.outputs[0]
  const target = out.type === 'uv' ? { n: [node.type, 0, 0] as const, p: ['pattern.noise', 1, 0, { uv: ['n', 'uv'] as const }] as const, o: ['output.surface', 2, 0, { height: ['p', 'value'] as const }] as const } : { n: [node.type, 0, 0] as const, o: ['output.surface', 1, 0, { color: ['n', out.id] as const }] as const }
  assert.ok(compileMaterialGraph(buildGraph(target as never)).glsl.length > 80, node.type)
}

// ── Логика ──
const calls: string[] = []
let player: GraphVec3 = [100, 0, 0]
const flags = new Map<string, boolean>()
const log = (name: string) => (...args: unknown[]) => { calls.push(`${name}(${args.map((item) => JSON.stringify(item)).join(',')})`) }
const host: LogicHost = {
  playerPosition: () => player, objectPosition: (id) => (id === 'door' ? [0, 0, 0] : id === 'lamp' ? [5, 0, 0] : null),
  moveObject: log('move'), rotateObject: log('rotate'), setVisible: log('visible'), setLight: log('light'), setLightColor: log('color'), impulse: log('impulse'), setSound: log('soundOf'),
  heal: log('heal'), damage: log('damage'), teleport: log('teleport'), give: log('give'), hasItem: () => true, setFlag: (name, value) => { flags.set(name, value) }, getFlag: (name) => flags.get(name) === true,
  message: log('message'), sound: log('sound'), setTime: log('time'), quest: log('quest'), mood: log('mood'),
}
const step = (vm: LogicRuntime, seconds: number, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) vm.update(dt) }
const vm = new LogicRuntime(host, () => 0.5)
vm.add(defaultLogicGraph(), null)
vm.add(buildGraph({
  enter: ['event.enter', 0, 0, { radius: 3 }], exit: ['event.exit', 0, 1, { radius: 3 }],
  open: ['object.move', 1, 0, { run: ['enter', 'then'], offset: [0, 3, 0], seconds: 0.5 }],
  wait: ['flow.delay', 1, 1, { run: ['exit', 'then'], seconds: 1 }],
  close: ['object.move', 2, 1, { run: ['wait', 'then'], offset: [0, 0, 0], seconds: 0.5 }],
  tell: ['flow.signal', 2, 0, { run: ['open', 'then'], name: 'opened' }],
}), 'door')
vm.add(buildGraph({
  signal: ['event.custom', 0, 0, { name: 'opened' }], count: ['var.add', 1, 0, { run: ['signal', 'then'], name: 'n', value: 1 }],
  get: ['var.get', 1, 1, { name: 'n' }], check: ['math.compare', 2, 1, { a: ['get', 'value'], b: 2 }],
  branch: ['flow.branch', 2, 0, { run: ['count', 'then'], condition: ['check', 'value'] }],
  on: ['object.light', 3, 0, { run: ['branch', 'true'], intensity: 9 }], off: ['object.light', 3, 1, { run: ['branch', 'false'], intensity: 1 }],
  use: ['event.use', 0, 2, { prompt: 'Включить' }], text: ['text.join', 1, 2, { a: 'Счёт ', b: ['get', 'value'] }], say: ['world.message', 2, 2, { run: ['use', 'then'], text: ['text', 'value'] }],
}), 'lamp')
assert.deepEqual(vm.errors, [])
step(vm, 0.1)
assert.deepEqual(calls.splice(0), ['message("Уровень запущен")'])
player = [1, 0, 0]; step(vm, 0.1)
assert.deepEqual(calls.splice(0), ['move("door",[0,3,0],0.5,true)', 'light("lamp",1)'], 'вход в зону, сигнал и ветвление')
player = [100, 0, 0]; step(vm, 0.5); assert.deepEqual(calls.splice(0), [], 'пауза ещё идёт')
step(vm, 0.8); assert.deepEqual(calls.splice(0), ['move("door",[0,0,0],0.5,true)'])
player = [1, 0, 0]; step(vm, 0.1); assert.equal(calls.splice(0)[1], 'light("lamp",9)', 'переменная накопилась')
const [prompt] = vm.usePrompts()
assert.equal(prompt.prompt, 'Включить'); assert.equal(prompt.objectId, 'lamp')
prompt.run(); assert.deepEqual(calls.splice(0), ['message("Счёт 2")'])
const endless = new LogicRuntime(host)
endless.add(buildGraph({ s: ['event.start', 0, 0], j: ['flow.sequence', 1, 0, { run: ['s', 'then'] }], k: ['flow.sequence', 2, 0, { run: ['j', 'a'] }] }), null)
endless.add({ version: 1, nodes: [{ id: 's', type: 'event.start', x: 0, y: 0 }, { id: 'x', type: 'var.add', x: 0, y: 0 }, { id: 'y', type: 'flow.sequence', x: 0, y: 0 }], links: [{ id: '1', from: 's', out: 'then', to: 'x', in: 'run' }, { id: '2', from: 'x', out: 'then', to: 'y', in: 'run' }, { id: '3', from: 'y', out: 'a', to: 'x', in: 'run' }] }, 'loop')
endless.update(0.016)
assert.match(endless.errors[0].message, /бюджет/, 'бесконечный цикл остановлен')
endless.update(0.016); assert.equal(endless.errors.length, 1, 'сломанный граф не спамит ошибками')
const order: string[] = []
const loops = new LogicRuntime({ ...host, message: (value) => { order.push(value) } })
loops.add(buildGraph({
  s: ['event.start', 0, 0], l: ['flow.loop', 1, 0, { run: ['s', 'then'], count: 2 }], i: ['flow.loop', 2, 0, { run: ['l', 'body'], count: 2 }],
  t: ['text.join', 2, 1, { a: ['l', 'index'], b: ['i', 'index'] }], m: ['world.message', 3, 0, { run: ['i', 'body'], text: ['t', 'value'] }],
  d: ['world.message', 2, 2, { run: ['l', 'then'], text: 'конец' }],
}), null)
loops.update(0.016)
assert.deepEqual(loops.errors, []); assert.deepEqual(order, ['00', '01', '10', '11', 'конец'], 'вложенные циклы идут по порядку')
const echo = new LogicRuntime(host)
echo.add(buildGraph({ s: ['event.custom', 0, 0, { name: 'x' }], e: ['flow.signal', 1, 0, { run: ['s', 'then'], name: 'x' }] }), 'echo')
echo.signal('x'); assert.match(echo.errors[0].message, /по кругу/)
assert.deepEqual([...LogicRuntime.movedObjects(buildGraph({ e: ['event.start', 0, 0], r: ['object.ref', 0, 1, { object: 'gate' }], m: ['object.move', 1, 0, { run: ['e', 'then'], target: ['r', 'object'] }], q: ['object.rotate', 2, 0, { run: ['m', 'then'] }] }), 'me')].sort(), ['gate', 'me'])
assert.ok(hasGraphErrors(validateGraph({ version: 1, nodes: [{ id: 'z', type: 'нет', x: 0, y: 0 }], links: [] }, LOGIC_REGISTRY)))
assert.ok(GEOMETRY_REGISTRY.size + MATERIAL_REGISTRY.size + LOGIC_REGISTRY.size > 80)
console.log(`STUDIO GRAPHS OK: ${GEOMETRY_REGISTRY.size} узлов геометрии, ${MATERIAL_REGISTRY.size} материалов, ${LOGIC_REGISTRY.size} логики, ${MATERIAL_PRESETS.length} пресетов`)

// Журнал исполнения для студии: сколько раз сработал узел и что шло по проводу.
{
  const water: [number, number][] = []
  const traced = new LogicRuntime({ ...host, setWater: (level, seconds) => { water.push([level, seconds]) } })
  traced.add({ version: 1, nodes: [
    { id: 'start', type: 'event.start', x: 0, y: 0 }, { id: 'wait', type: 'flow.delay', x: 1, y: 0, values: { seconds: 0.5 } },
    { id: 'sum', type: 'math.op', x: 1, y: 1, values: { a: 2, b: 3 } }, { id: 'rise', type: 'world.water', x: 2, y: 0, values: { seconds: 4 } },
  ], links: [{ id: 'a', from: 'start', out: 'then', to: 'wait', in: 'run' }, { id: 'b', from: 'wait', out: 'then', to: 'rise', in: 'run' }, { id: 'c', from: 'sum', out: 'value', to: 'rise', in: 'level' }] }, 'gate')
  traced.trace = new LogicTrace()
  step(traced, 0.2)
  assert.deepEqual(traced.trace.take(), [{ owner: 'gate', nodes: [['start', 1], ['wait', 1]], values: [] }])
  step(traced, 0.6)
  assert.deepEqual(traced.trace.take(), [{ owner: 'gate', nodes: [['rise', 1]], values: [['sum:value', '5']] }], 'пауза не считается сработавшей второй раз')
  assert.deepEqual(water, [[5, 4]])
  assert.deepEqual(traced.trace.take(), [], 'посылка не растёт со временем')
}

// Событие по часам: через полночь, один раз за круг, перевод стрелок не считается.
{
  let hour = 23
  const rung: string[] = []
  const clock = new LogicRuntime({ ...host, hour: () => hour, message: (text) => { rung.push(text) } })
  clock.add({ version: 1, nodes: [
    { id: 'at', type: 'event.hour', x: 0, y: 0, values: { hour: 0.5 } }, { id: 'say', type: 'world.message', x: 1, y: 0, values: { text: 'бой' } },
  ], links: [{ id: 'a', from: 'at', out: 'then', to: 'say', in: 'run' }] }, 'gate')
  const to = (next: number) => { hour = next; clock.update(0.016) }
  to(23); to(23.9); assert.equal(rung.length, 0)
  to(0.4); assert.equal(rung.length, 0); to(0.5); assert.equal(rung.length, 1, 'час наступил после полуночи')
  to(0.6); to(0.6); assert.equal(rung.length, 1, 'повтора нет')
  to(20); assert.equal(rung.length, 1, 'скачок больше полусуток — перевод стрелок')
  to(6); assert.equal(rung.length, 2, 'ночь прошла через отметку')
  to(0.2); assert.equal(rung.length, 2, 'стрелки назад')
  to(0.7); assert.equal(rung.length, 3)
  assert.deepEqual(clock.errors, [])
}
