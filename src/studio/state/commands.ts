import * as THREE from 'three'
import type { Graph } from '../../engine/graph/types'
import { defaultGeometryGraph } from '../../engine/geometry-graph/evaluate'
import { defaultLogicGraph } from '../../engine/logic/vm'
import { defaultMaterialGraph } from '../../engine/material-graph/presets'
import type { PolyMesh } from '../../engine/mesh/poly-mesh'
import { baseObject, presetMaterial, sceneIds, uniqueId } from '../../engine/scene/create'
import { objectMesh } from '../../engine/scene/shape'
import type { SceneDocument, SceneObject, Vec3 } from '../../engine/scene/types'
import { edit, objectById, setStudio, studio, toast } from './store'
import { decompose, localMatrix, worldMatrix } from './transforms'

/** Объекты вместе со всеми вложенными. */
export function withDescendants(document: SceneDocument, ids: Iterable<string>): Set<string> {
  const all = new Set(ids)
  for (let grown = true; grown;) { grown = false; for (const item of document.objects) if (item.parent && all.has(item.parent) && !all.has(item.id)) { all.add(item.id); grown = true } }
  return all
}
const sweepMeshes = (draft: SceneDocument) => { const used = new Set(draft.objects.map((item) => item.mesh)); for (const key of Object.keys(draft.meshes)) if (!used.has(key)) delete draft.meshes[key] }
const ensurePreset = (draft: SceneDocument, id: string) => { if (id && !draft.materials.some((item) => item.id === id)) { try { draft.materials.push(presetMaterial(id)) } catch { /* материал сцены, а не библиотеки */ } } }

export interface NewObject { object: Omit<SceneObject, 'id'>; mesh?: PolyMesh; presets?: string[] }
export function addObject({ object, mesh, presets = [] }: NewObject, position?: Vec3): string {
  const { document } = studio()
  if (!document) return ''
  const id = uniqueId(object.kind, sceneIds(document))
  edit(`Добавить: ${object.name}`, (draft) => {
    for (const preset of presets) ensurePreset(draft, preset)
    const names = new Set(draft.objects.map((item) => item.name))
    let name = object.name
    for (let index = 2; names.has(name); index++) name = `${object.name} ${index}`
    const next: SceneObject = { ...object, id, name, ...(position ? { position } : {}) }
    if (mesh) { next.mesh = uniqueId(id, new Set(Object.keys(draft.meshes))); draft.meshes[next.mesh] = mesh }
    draft.objects.push(next)
  }, { selection: [id] })
  setStudio({ panel: 'object' })
  return id
}
export function removeObjects(ids: readonly string[]) {
  const { document } = studio()
  if (!document || !ids.length) return
  const all = withDescendants(document, ids)
  if (!document.objects.some((item) => item.kind === 'spawn' && !all.has(item.id))) { toast('Единственную точку старта удалить нельзя', 'error'); for (const item of document.objects) if (item.kind === 'spawn') all.delete(item.id) }
  if (!all.size) return
  edit('Удалить', (draft) => { draft.objects = draft.objects.filter((item) => !all.has(item.id)); sweepMeshes(draft) }, { selection: [] })
  setStudio({ editing: null, elements: [] })
}
export function duplicateObjects(ids: readonly string[], offset: Vec3 = [0.5, 0, 0.5]): string[] {
  const { document } = studio()
  if (!document || !ids.length) return []
  const all = withDescendants(document, ids), used = sceneIds(document), names = new Map<string, string>()
  for (const id of all) { const next = uniqueId(id.replace(/-\d+$/, ''), used); used.add(next); names.set(id, next) }
  const roots = ids.filter((id) => { const parent = objectById(document, id)?.parent; return !parent || !all.has(parent) }).map((id) => names.get(id)!)
  edit('Дублировать', (draft) => {
    for (const source of document.objects) {
      if (!all.has(source.id)) continue
      const id = names.get(source.id)!, inner = !!source.parent && all.has(source.parent)
      const position = inner ? source.position : (source.position.map((value, axis) => value + offset[axis]) as Vec3)
      draft.objects.push({ ...source, id, position, ...(inner ? { parent: names.get(source.parent!) } : {}) })
    }
  }, { selection: roots })
  return roots
}
export const patchObjects = (ids: readonly string[], label: string, recipe: (object: SceneObject) => void, key?: string) =>
  edit(label, (draft) => { for (const object of draft.objects) if (ids.includes(object.id)) recipe(object) }, key ? { key } : {})

export function groupObjects(ids: readonly string[]) {
  const { document } = studio()
  if (!document || ids.length < 2) return toast('Выберите хотя бы два объекта')
  const roots = ids.map((id) => objectById(document, id)!).filter((item) => item && !(item.parent && ids.includes(item.parent)))
  const center = roots.reduce((sum, item) => sum.add(new THREE.Vector3().setFromMatrixPosition(worldMatrix(document, item))), new THREE.Vector3()).divideScalar(roots.length)
  center.y = Math.min(...roots.map((item) => worldMatrix(document, item).elements[13]))
  const id = uniqueId('group', sceneIds(document))
  const inverse = new THREE.Matrix4().makeTranslation(center).invert()
  const placed = new Map(roots.map((item) => [item.id, decompose(worldMatrix(document, item).premultiply(inverse))]))
  edit('Сгруппировать', (draft) => {
    draft.objects.push(baseObject(id, 'Группа', 'group', center.toArray() as Vec3))
    for (const object of draft.objects) { const next = placed.get(object.id); if (next) Object.assign(object, next, { parent: id }) }
  }, { selection: [id] })
}
export function ungroupObjects(ids: readonly string[]) {
  const { document } = studio()
  if (!document) return
  const groups = document.objects.filter((item) => ids.includes(item.id) && item.kind === 'group')
  if (!groups.length) return
  const freed: string[] = []
  edit('Разгруппировать', (draft) => {
    for (const group of groups) for (const object of draft.objects) {
      if (object.parent !== group.id) continue
      const source = objectById(document, object.id)!
      Object.assign(object, decompose(localMatrix(source).premultiply(localMatrix(group))))
      if (group.parent) object.parent = group.parent
      else delete object.parent
      freed.push(object.id)
    }
    draft.objects = draft.objects.filter((item) => !groups.some((group) => group.id === item.id))
  })
  setStudio({ selection: freed })
}

/** Записывает сетку. Общая с копиями сетка сначала отделяется: правка одной копии не меняет другие. */
export function setMesh(id: string, mesh: PolyMesh, label: string, key?: string) {
  edit(label, (draft) => {
    const object = draft.objects.find((item) => item.id === id)
    if (!object || object.kind !== 'mesh') return
    if (draft.objects.some((item) => item.id !== id && item.mesh === object.mesh)) object.mesh = uniqueId(id, new Set(Object.keys(draft.meshes)))
    draft.meshes[object.mesh!] = mesh
  }, key ? { key } : {})
}
/** Любой построенный объект становится свободной сеткой. Действие обратимо через отмену. */
export function convertToMesh(id: string): boolean {
  const { document } = studio()
  const object = objectById(document, id)
  if (!document || !object || object.kind === 'mesh') return object?.kind === 'mesh'
  const mesh = objectMesh(document, object)
  if (!mesh) return false
  edit('Превратить в сетку', (draft) => {
    const target = draft.objects.find((item) => item.id === id)!
    const key = uniqueId(id, new Set(Object.keys(draft.meshes)))
    draft.meshes[key] = mesh
    target.kind = 'mesh'; target.mesh = key
    delete target.wall; delete target.graph
  })
  toast(object.kind === 'wall' ? 'Стена стала свободной сеткой. Проёмы больше не параметры' : 'Объект стал свободной сеткой')
  return true
}

export function assignMaterial(ids: readonly string[], material: string, slot?: number) {
  const { document } = studio()
  if (!document) return
  const targets = document.objects.filter((item) => ids.includes(item.id) && ['mesh', 'wall', 'procedural'].includes(item.kind))
  if (!targets.length) return toast('Выберите объект, чтобы назначить материал')
  edit('Назначить материал', (draft) => {
    ensurePreset(draft, material)
    for (const object of draft.objects) {
      if (!targets.some((item) => item.id === object.id)) continue
      const slots = [...(object.slots ?? [])]
      if (slot === undefined) { if (object.kind === 'wall' || slots.length <= 1) slots[0] = material; else slots.fill(material) } else { while (slots.length <= slot) slots.push(slots[0] ?? ''); slots[slot] = material }
      object.slots = slots
    }
  })
}
export function createMaterial(source?: { name: string; graph: Graph }): string {
  const { document } = studio()
  if (!document) return ''
  const id = uniqueId('material', new Set(document.materials.map((item) => item.id)))
  edit('Новый материал', (draft) => { draft.materials.push({ id, name: source ? `${source.name} — копия` : `Материал ${draft.materials.length + 1}`, graph: source?.graph ?? defaultMaterialGraph() }) })
  return id
}
export function removeMaterial(id: string) {
  edit('Удалить материал', (draft) => { draft.materials = draft.materials.filter((item) => item.id !== id); for (const object of draft.objects) if (object.slots?.includes(id)) object.slots = object.slots.map((slot) => (slot === id ? '' : slot)) })
  if (studio().graph?.id === id) setStudio({ graph: null })
}

export function graphOf(document: SceneDocument, target: { type: string; id: string | null }): Graph | null {
  if (target.type === 'material') return document.materials.find((item) => item.id === target.id)?.graph ?? null
  const object = objectById(document, target.id)
  if (target.type === 'geometry') return object?.graph ?? null
  return target.id ? (object?.logic ?? null) : document.logic
}
export function setGraph(target: { type: string; id: string | null }, graph: Graph, label: string, key?: string) {
  edit(label, (draft) => {
    if (target.type === 'material') { const material = draft.materials.find((item) => item.id === target.id); if (material) material.graph = graph; return }
    const object = draft.objects.find((item) => item.id === target.id)
    if (target.type === 'geometry') { if (object) object.graph = graph } else if (object) object.logic = graph
    else if (!target.id) draft.logic = graph
  }, key ? { key } : {})
}
export function openLogic(id: string | null) {
  const { document } = studio()
  if (!document) return
  const target = { type: 'logic' as const, id }
  if (!graphOf(document, target)?.nodes.length) setGraph(target, id ? { version: 1, nodes: [{ id: 'use', type: 'event.use', x: 60, y: 80 }], links: [] } : defaultLogicGraph(), 'Создать логику')
  setStudio({ graph: target })
}
export const newProcedural = (): NewObject => ({ object: { ...baseObject('', 'Генератор', 'procedural'), graph: defaultGeometryGraph(), slots: ['concrete'], body: 'static' }, presets: ['concrete'] })
