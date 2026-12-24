import { bevelEdges, collapseVertices, deleteFaces, deleteVertices, extrudeFaces, fillHoles, insetFaces, loopCut, mirrorMesh, setFaceSlot, subdivide, type MeshEdit } from '../../engine/mesh/operations'
import { edgeFaces, edgeKey, flipFaces, parseEdge, weld, type PolyMesh } from '../../engine/mesh/poly-mesh'
import { setMesh } from './commands'
import { objectById, setStudio, studio, toast, type Element } from './store'

export interface MeshOperation {
  id: string
  label: string
  key?: string
  /** Режимы, в которых операция имеет смысл. Пусто — вся сетка, выделение не нужно. */
  needs: readonly Element[]
  amount?: { label: string; value: number; min: number; max: number; step: number }
  run(mesh: PolyMesh, selection: ElementSelection, amount: number): MeshEdit
}
export interface ElementSelection { faces: number[]; edges: string[]; vertices: Set<number> }
export interface LastOperation { object: string; operation: string; base: PolyMesh; elements: string[]; element: Element; amount: number }

/** Приводит выделение любого вида к граням, рёбрам и вершинам одновременно. */
export function resolveElements(mesh: PolyMesh, element: Element, ids: readonly string[]): ElementSelection {
  const vertices = new Set<number>(), faces: number[] = [], edges = new Set<string>()
  if (element === 'face') for (const id of ids) { const loop = mesh.f[+id]; if (!loop) continue; faces.push(+id); loop.forEach((vertex, index) => { vertices.add(vertex); edges.add(edgeKey(vertex, loop[(index + 1) % loop.length])) }) }
  else {
    if (element === 'edge') for (const id of ids) { const [a, b] = parseEdge(id); if (mesh.v[a] && mesh.v[b]) { edges.add(edgeKey(a, b)); vertices.add(a); vertices.add(b) } }
    else for (const id of ids) if (mesh.v[+id]) vertices.add(+id)
    mesh.f.forEach((loop, index) => { if (loop.every((vertex) => vertices.has(vertex))) faces.push(index); if (element === 'vertex') loop.forEach((vertex, at) => { const next = loop[(at + 1) % loop.length]; if (vertices.has(vertex) && vertices.has(next)) edges.add(edgeKey(vertex, next)) }) })
  }
  return { faces, edges: [...edges], vertices }
}

export const MESH_OPERATIONS: readonly MeshOperation[] = [
  { id: 'extrude', label: 'Выдавить', key: 'E', needs: ['face'], amount: { label: 'Высота, м', value: 0.4, min: -20, max: 20, step: 0.05 }, run: (mesh, { faces }, amount) => extrudeFaces(mesh, faces, amount) },
  { id: 'inset', label: 'Вставка', key: 'I', needs: ['face'], amount: { label: 'Отступ, м', value: 0.1, min: 0.001, max: 10, step: 0.01 }, run: (mesh, { faces }, amount) => insetFaces(mesh, faces, amount) },
  { id: 'bevel', label: 'Фаска', key: 'B', needs: ['edge', 'face'], amount: { label: 'Ширина, м', value: 0.04, min: 0.001, max: 5, step: 0.005 }, run: (mesh, { edges }, amount) => bevelEdges(mesh, edges, amount) },
  { id: 'loop', label: 'Разрез кольцом', key: 'R', needs: ['edge'], amount: { label: 'Место', value: 0.5, min: 0.02, max: 0.98, step: 0.01 }, run: (mesh, { edges }, amount) => loopCut(mesh, edges[0], amount) },
  { id: 'delete', label: 'Удалить', key: 'Del', needs: ['face', 'edge', 'vertex'], run: (mesh, { faces, edges, vertices }) => {
    if (studio().element === 'vertex') return { mesh: deleteVertices(mesh, vertices) }
    if (studio().element === 'face') return { mesh: deleteFaces(mesh, new Set(faces)) }
    const owners = edgeFaces(mesh)
    return { mesh: deleteFaces(mesh, new Set(edges.flatMap((edge) => owners.get(edge) ?? []))) }
  } },
  { id: 'merge', label: 'Слить в точку', key: 'M', needs: ['vertex', 'edge', 'face'], run: (mesh, { vertices }) => collapseVertices(mesh, [...vertices]) },
  { id: 'fill', label: 'Закрыть дыры', key: 'H', needs: [], run: (mesh) => fillHoles(mesh) },
  { id: 'smooth', label: 'Сгладить', needs: [], run: (mesh) => ({ mesh: subdivide(mesh, true) }) },
  { id: 'divide', label: 'Разделить', needs: [], run: (mesh) => ({ mesh: subdivide(mesh, false) }) },
  { id: 'flip', label: 'Вывернуть', needs: [], run: (mesh, { faces }) => ({ mesh: flipFaces(mesh, faces.length ? new Set(faces) : undefined) }) },
  { id: 'mirror', label: 'Отразить по X', needs: [], run: (mesh) => ({ mesh: mirrorMesh(mesh, 0) }) },
  { id: 'weld', label: 'Сварить близкие', needs: [], amount: { label: 'Допуск, м', value: 0.001, min: 0.0001, max: 1, step: 0.001 }, run: (mesh, _, amount) => ({ mesh: weld(mesh, amount) }) },
]
const available = (operation: MeshOperation, element: Element, count: number) => !operation.needs.length || (operation.needs.includes(element) && count > 0)
export const operationsFor = (element: Element, count: number) => MESH_OPERATIONS.map((operation) => ({ operation, enabled: available(operation, element, count) }))

let last: LastOperation | null = null
export const lastOperation = () => (last && studio().editing === last.object ? last : null)

function apply(target: LastOperation, key: string) {
  const operation = MESH_OPERATIONS.find((item) => item.id === target.operation)!
  try {
    const result = operation.run(target.base, resolveElements(target.base, target.element, target.elements), target.amount)
    if (!result.mesh.f.length) return toast('Нельзя удалить всю сетку: удалите объект целиком', 'error')
    if (result.mesh === target.base) return toast('Операция ничего не изменила')
    setMesh(target.object, result.mesh, operation.label, key)
    const element: Element = result.faces?.length ? 'face' : result.edges?.length ? 'edge' : result.vertices?.length ? 'vertex' : target.element
    setStudio({ element, elements: (result.faces?.map(String) ?? result.edges ?? result.vertices?.map(String) ?? []) })
  } catch (error) { toast(error instanceof Error ? error.message : String(error), 'error') }
}
let serial = 0
export function runOperation(id: string, amount?: number) {
  const { document, editing, element, elements } = studio()
  const object = objectById(document, editing), operation = MESH_OPERATIONS.find((item) => item.id === id)
  if (!document || !object?.mesh || !operation) return
  if (!available(operation, element, elements.length)) return toast(`«${operation.label}»: ${operation.needs.includes(element) ? 'сначала выделите элементы' : 'не работает в этом режиме выделения'}`)
  last = { object: object.id, operation: id, base: document.meshes[object.mesh], elements: [...elements], element, amount: amount ?? operation.amount?.value ?? 0 }
  serial++
  apply(last, `op:${serial}`)
}
/** Меняет параметр последней операции, пересчитывая её от исходной сетки. */
export function adjustOperation(amount: number) { if (!last) return; last = { ...last, amount }; apply(last, `op:${serial}`) }
export const forgetOperation = () => { last = null }

export function setElementSlot(slot: number) {
  const { document, editing, element, elements } = studio(), object = objectById(document, editing)
  if (!document || !object?.mesh) return
  const mesh = document.meshes[object.mesh], { faces } = resolveElements(mesh, element, elements)
  if (!faces.length) return toast('Выделите грани, чтобы назначить им материал')
  setMesh(object.id, setFaceSlot(mesh, new Set(faces), slot), 'Материал граней')
}
