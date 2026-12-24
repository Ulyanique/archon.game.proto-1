import { evaluateGeometryGraph } from '../geometry-graph/evaluate'
import type { PolyMesh } from '../mesh/poly-mesh'
import type { SceneDocument, SceneObject } from './types'
import { WALL_SLOTS, wallMesh } from './wall-mesh'

/** Единственное место, где вид объекта превращается в сетку: редактор, игра и экспорт согласованы. */
export function objectMesh(document: Pick<SceneDocument, 'meshes'>, object: SceneObject): PolyMesh | null {
  if (object.kind === 'mesh') return document.meshes[object.mesh!] ?? null
  if (object.kind === 'wall') return wallMesh(object.wall!)
  if (object.kind === 'procedural') return evaluateGeometryGraph(object.graph!)
  return null
}
/** Источник формы для сравнения по ссылке: неизменившийся объект не перестраивается. */
export const shapeSource = (document: Pick<SceneDocument, 'meshes'>, object: SceneObject): unknown =>
  object.kind === 'mesh' ? document.meshes[object.mesh!] : object.kind === 'wall' ? object.wall : object.kind === 'procedural' ? object.graph : object.kind === 'model' ? object.asset : object.kind === 'actor' ? object.actor : null
export const slotNames = (object: SceneObject, mesh: PolyMesh | null): string[] => {
  if (object.kind === 'wall') return [...WALL_SLOTS]
  const count = Math.max(1, object.slots?.length ?? 0, ...(mesh?.m ? [mesh.m.reduce((max, slot) => Math.max(max, slot), 0) + 1] : []))
  return Array.from({ length: count }, (_, index) => `Материал ${index + 1}`)
}
