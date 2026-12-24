import assert from 'node:assert/strict'
import { boxMesh } from '../src/engine/mesh/primitives'
import { baseObject, createScene } from '../src/engine/scene/create'
import { sceneProblem } from '../src/engine/scene/validate'
import { copyObjects, pasteObjects } from '../src/studio/state/clipboard'
import { addObject, assignMaterial, convertToMesh, duplicateObjects, groupObjects, patchObjects, removeObjects, setMesh, ungroupObjects } from '../src/studio/state/commands'
import { adjustOperation, runOperation } from '../src/studio/state/mesh-ops'
import { objectById, redo, setStudio, settle, studio, undo } from '../src/studio/state/store'
import { worldMatrix } from '../src/studio/state/transforms'
import { arrange } from '../src/studio/graph/layout'
import { MATERIAL_PRESETS } from '../src/engine/material-graph/presets'
import { MATERIAL_REGISTRY } from '../src/engine/material-graph/nodes'

const scene = createScene('test', 'Тест', 'room')
setStudio({ document: scene, saved: scene })
const doc = () => studio().document!, get = (id: string) => objectById(doc(), id)!
const valid = (label: string) => assert.equal(sceneProblem(JSON.parse(JSON.stringify(doc()))), null, label)
const place = (id: string) => worldMatrix(doc(), get(id)).elements.map((value) => Math.round(value * 1e3) / 1e3)

// Каждое действие обратимо и не трогает соседние объекты.
const id = addObject({ object: { ...baseObject('', 'Куб', 'mesh'), slots: ['brick'], body: 'static' }, mesh: boxMesh(), presets: ['brick'] }, [1, 0, 2])
assert.equal(doc().objects[1], scene.objects[1], 'неизменившиеся объекты остаются теми же ссылками')
assert.ok(doc().materials.some((item) => item.id === 'brick')); valid('добавление')
undo(); assert.equal(doc(), scene); redo(); assert.ok(get(id))

// Перетаскивание — один шаг отмены, следующее — другой.
const steps = studio().past.length
for (let i = 1; i <= 20; i++) patchObjects([id], 'Двигать', (object) => { object.position = [i, 0, 2] }, 'drag')
assert.equal(studio().past.length, steps + 1); settle()
patchObjects([id], 'Двигать', (object) => { object.position = [50, 0, 2] }, 'drag'); assert.equal(studio().past.length, steps + 2)
undo(); assert.equal(get(id).position[0], 20)

// Правка одной копии не меняет другую.
const [copy] = duplicateObjects([id]); assert.equal(get(copy).mesh, get(id).mesh)
setMesh(copy, boxMesh(5, 5, 5), 'Сетка'); assert.notEqual(get(copy).mesh, get(id).mesh); assert.equal(Math.max(...doc().meshes[get(id).mesh!].v.flat()), 1); valid('копия')

// Группа и разгруппировка сохраняют место в мире даже с поворотом.
patchObjects([copy], 'Поворот', (object) => { object.rotation = [10, 35, 0] })
const before = [place(id), place(copy)]
groupObjects([id, copy]); const group = studio().selection[0]
assert.deepEqual([place(id), place(copy)], before); valid('группа')
patchObjects([group], 'Сдвиг', (object) => { object.position = [object.position[0] + 3, object.position[1], object.position[2]] })
assert.ok(Math.abs(place(id)[12] - before[0][12] - 3) < 2e-3); undo()
ungroupObjects([group]); assert.deepEqual([place(id), place(copy)], before); assert.equal(objectById(doc(), group), undefined)

// Параметр последней операции пересчитывается от исходной сетки одним шагом истории.
setStudio({ editing: id, element: 'face', elements: ['0'] })
const history = studio().past.length
runOperation('extrude'); adjustOperation(1); adjustOperation(2)
assert.equal(studio().past.length, history + 1); assert.equal(doc().meshes[get(id).mesh!].f.length, 10); valid('операция'); undo(); assert.equal(doc().meshes[get(id).mesh!].f.length, 6)
setStudio({ editing: null, elements: [] })

// Стена → сетка → отмена возвращает параметры проёмов.
convertToMesh('wall-south'); assert.equal(get('wall-south').kind, 'mesh'); valid('стена в сетку'); undo(); assert.equal(get('wall-south').wall!.openings.length, 1)
assignMaterial(['wall-south'], 'rust'); assert.deepEqual(get('wall-south').slots, ['rust', 'painted-metal', 'glass'], 'рама и стекло стены сохраняют материалы')

// Вставка в другую сцену приносит сетки и материалы.
setStudio({ selection: [id] }); copyObjects()
setStudio({ document: createScene('other', 'Другая', 'empty'), past: [], future: [], selection: [] }); pasteObjects()
assert.equal(studio().selection.length, 1); assert.ok(doc().materials.some((item) => item.id === 'brick')); valid('вставка')

// Единственный старт удалить нельзя; удаление группы удаляет вложенное и его сетки.
removeObjects(doc().objects.map((item) => item.id)); assert.deepEqual(doc().objects.map((item) => item.kind), ['spawn']); assert.deepEqual(doc().meshes, {}); valid('удаление')

for (const preset of MATERIAL_PRESETS) { const graph = arrange(preset.graph, MATERIAL_REGISTRY); assert.equal(new Set(graph.nodes.map((node) => `${node.x}:${node.y}`)).size, graph.nodes.length); assert.deepEqual(graph.links, preset.graph.links) }
console.log('STUDIO STATE OK: история, копии, группы, сетки, буфер, удаление')
process.exit(0)
