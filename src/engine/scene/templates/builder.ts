import type { Graph, GraphValue } from '../../graph/types'
import type { Point, PolyMesh } from '../../mesh/poly-mesh'
import { addToScene, baseObject } from '../factory'
import type { ActorShape, LightShape, SceneDocument, SceneObject, SoundShape, Vec3, WallOpening } from '../types'

export type Step = readonly [type: string, x: number, y: number, values?: Record<string, GraphValue>]
/** Граф логики: узлы по именам и провода «узел.выход > узел.вход». Для исполнения имена пинов можно опустить. */
export function logic(nodes: Record<string, Step>, wires: readonly string[]): Graph {
  return {
    version: 1,
    nodes: Object.entries(nodes).map(([id, [type, x, y, values]]) => ({ id, type, x: 40 + x * 270, y: 40 + y * 170, ...(values ? { values } : {}) })),
    links: wires.map((wire, index) => { const [[from, out = 'then'], [to, input = 'run']] = wire.split('>').map((side) => side.trim().split('.')); return { id: `l${index + 1}`, from, out, to, in: input } }),
  }
}
export const translate = (mesh: PolyMesh, by: Point): PolyMesh => ({ ...mesh, v: mesh.v.map((point) => [point[0] + by[0], point[1] + by[1], point[2] + by[2]]) })

/** Короткая запись сцены кодом: шаблоны и примеры собираются одинаково и не повторяют описание объектов. */
export function sceneBuilder(scene: SceneDocument) {
  const meshes: Record<string, PolyMesh> = {}
  const put = (key: string, title: string, position: Vec3, extra: Partial<SceneObject> = {}) => addToScene(scene, { ...baseObject(key, title, 'group', position), ...extra })
  /** Одинаковые предметы делят одну сетку: в игре они рисуются одним вызовом. */
  const solid = (key: string, title: string, mesh: string, build: () => PolyMesh, position: Vec3, slot: string, extra: Partial<SceneObject> = {}) => { meshes[mesh] ??= build(); put(key, title, position, { kind: 'mesh', mesh, slots: [slot], body: 'static', ...extra }) }
  const light = (key: string, title: string, position: Vec3, shape: Partial<LightShape>, extra: Partial<SceneObject> = {}) => put(key, title, position, { kind: 'light', light: { type: 'point', color: '#ffcf96', intensity: 12, range: 12, angle: 60, shadow: true, flicker: 0, ...shape }, ...extra })
  const sound = (key: string, title: string, position: Vec3, shape: Pick<SoundShape, 'type' | 'volume' | 'radius'>, parent?: string) => put(key, title, position, { kind: 'sound', sound: { ...shape, enabled: true }, ...(parent ? { parent } : {}) })
  const actor = (key: string, title: string, position: Vec3, shape: ActorShape, yaw = 0) => put(key, title, position, { kind: 'actor', actor: shape, rotation: [0, yaw, 0] })
  const wall = (key: string, title: string, position: Vec3, yaw: number, length: number, openings: Omit<WallOpening, 'id'>[] = [], slot = 'plaster', height = 2.8, parent: string | null = null) => put(key, title, position, { kind: 'wall', rotation: [0, yaw, 0], wall: { length, height, thickness: 0.2, openings: openings.map((item, index) => ({ ...item, id: `opening-${index + 1}` })) }, slots: [slot, 'painted-metal', 'glass'], body: 'static', ...(parent ? { parent } : {}) })
  return { put, solid, light, sound, actor, wall, /** Сетки попадают в документ последними, когда известны все. */ finish: () => { scene.meshes = meshes; return scene } }
}
