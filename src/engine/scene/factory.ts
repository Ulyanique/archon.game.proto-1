import { planeMesh } from '../mesh/primitives'
import type { PolyMesh } from '../mesh/poly-mesh'
import { MATERIAL_PRESETS } from '../material-graph/presets'
import type { SceneDocument, SceneLook, SceneMaterial, SceneObject, SceneSound, SceneWater, Vec3 } from './types'

export const DEFAULT_LOOK: SceneLook = { time: 16.4, timeSpeed: 0, exposure: 1.1, sun: 1, sunColor: '#ffffff', ambient: 1, ambientColor: '#ffffff', fog: 1, fogColor: '#ffffff', sky: 1, skyColor: '#ffffff', storm: 0.1, dust: 0.5 }
export const DEFAULT_WATER: SceneWater = { level: -0.6, waves: 0.15, shallow: '#4f8a7c', deep: '#0d3440', clarity: 4 }
export const DEFAULT_SOUND: SceneSound = { mood: 'wasteland', music: 0.7, wind: 0.6, room: 0.3 }

export const presetMaterial = (id: string): SceneMaterial => {
  const preset = MATERIAL_PRESETS.find((item) => item.id === id)
  if (!preset) throw new Error(`Нет материала «${id}»`)
  return { id: preset.id, name: preset.name, graph: preset.graph }
}
export function uniqueId(prefix: string, used: { has(id: string): boolean }): string {
  if (!used.has(prefix)) return prefix
  let index = 2
  while (used.has(`${prefix}-${index}`)) index++
  return `${prefix}-${index}`
}
export const sceneIds = (document: SceneDocument) => new Set(document.objects.map((item) => item.id))
export const baseObject = (id: string, name: string, kind: SceneObject['kind'], position: Vec3 = [0, 0, 0]): SceneObject => ({ id, name, kind, position, rotation: [0, 0, 0], scale: [1, 1, 1] })
export const emptyScene = (id: string, name: string): SceneDocument => ({ format: 'archon-scene', version: 1, id, name, objects: [], materials: [], meshes: {}, assets: [], look: { ...DEFAULT_LOOK }, sound: { ...DEFAULT_SOUND }, logic: { version: 1, nodes: [], links: [] } })

export const addToScene = (document: SceneDocument, object: SceneObject, mesh?: PolyMesh) => { document.objects.push(object); if (mesh) document.meshes[object.mesh!] = mesh }

// `|| 0` убирает минус ноль: JSON его не хранит, и файл отличался бы от сцены в памяти.
const round = (value: number) => Math.round(value * 1e3) / 1e3 || 0
/** Высота холмов в точке: по ней же расставляются предметы. Вокруг начала координат остаётся ровная площадка. */
export function terrainHeight(x: number, z: number, height = 7, flat = 14): number {
  const wave = Math.sin(x * 0.041 + 1.3) * Math.cos(z * 0.037) * 0.55 + Math.sin(x * 0.09 + z * 0.071) * 0.25 + Math.sin(z * 0.17 - x * 0.05) * 0.12
  const t = Math.min(1, Math.max(0, (Math.hypot(x, z) - flat) / 26))
  return round(wave * height * t * t * (3 - 2 * t))
}
/** Рельеф — обычная редактируемая сетка: её можно лепить теми же инструментами, что и предметы. */
export function terrainMesh(size = 160, cells = 64, height = 7, flat = 14): PolyMesh {
  const mesh = planeMesh(size, size, cells, cells)
  return { ...mesh, v: mesh.v.map(([x, , z]) => [round(x), terrainHeight(x, z, height, flat), round(z)]), smooth: 80 }
}

