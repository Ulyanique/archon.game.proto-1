import type { Graph } from '../graph/types'
import type { PolyMesh } from '../mesh/poly-mesh'

export type Vec3 = [number, number, number]
export type ObjectKind = 'mesh' | 'procedural' | 'wall' | 'model' | 'light' | 'sound' | 'actor' | 'spawn' | 'group'
export type BodyKind = 'static' | 'dynamic' | 'none'
export type LightKind = 'point' | 'spot'
export type OpeningKind = 'door' | 'window' | 'hole'

/** Проём задан в метрах от начала стены и от её низа. */
export interface WallOpening { id: string; kind: OpeningKind; x: number; y: number; width: number; height: number }
export interface WallShape { length: number; height: number; thickness: number; openings: WallOpening[] }
export interface LightShape { type: LightKind; color: string; intensity: number; range: number; angle: number; shadow: boolean; flicker: number }
export type SoundKind = 'fire' | 'generator' | 'drip' | 'wind' | 'radio' | 'water' | 'insects' | 'hum' | 'machine'
export interface SoundShape { type: SoundKind; volume: number; radius: number; enabled: boolean }
export interface ActorShape { kind: 'enemy' | 'npc' | 'pickup' | 'prop' | 'container'; id: string }

export interface SceneObject {
  id: string
  name: string
  kind: ObjectKind
  position: Vec3
  /** Углы Эйлера в градусах, порядок YXZ: первым читается поворот вокруг вертикали. */
  rotation: Vec3
  scale: Vec3
  hidden?: boolean
  locked?: boolean
  parent?: string
  body?: BodyKind
  mass?: number
  /** Материалы по номеру слота. Пустая строка — материал по умолчанию. */
  slots?: string[]
  /** Ключ в `SceneDocument.meshes`: копии делят одну сетку до правки. */
  mesh?: string
  graph?: Graph
  wall?: WallShape
  asset?: string
  light?: LightShape
  sound?: SoundShape
  actor?: ActorShape
  logic?: Graph
}
export interface SceneMaterial { id: string; name: string; graph: Graph }

export interface SceneLook {
  /** 0–24; 6 — восход, 18 — закат. */
  time: number
  /** Игровых часов в минуту. 0 — время стоит. */
  timeSpeed: number
  exposure: number
  sun: number
  sunColor: string
  ambient: number
  ambientColor: string
  fog: number
  fogColor: string
  sky: number
  skyColor: string
  storm: number
  dust: number
  /** Нет поля — в сцене нет воды. */
  water?: SceneWater
}
/** Одна водная гладь до горизонта. Берег и дно рисует рельеф сцены. */
export interface SceneWater {
  level: number
  /** Волнение 0–1: 0 — пруд, 0.3 — лёгкая волна, 1 — шторм. */
  waves: number
  shallow: string
  deep: string
  /** Глубина в метрах, на которой вода перестаёт просвечивать. */
  clarity: number
}
export type ScoreMood = 'none' | 'wasteland' | 'shelter' | 'ruins' | 'threat'
export interface SceneSound { mood: ScoreMood; music: number; wind: number; room: number }

export interface SceneDocument {
  format: 'archon-scene'
  version: 1
  id: string
  name: string
  objects: SceneObject[]
  materials: SceneMaterial[]
  meshes: Record<string, PolyMesh>
  /** Импортированные модели: содержимое хранится отдельно, в сцене только имя.
   *  `source` — исходный файл (или `игра: <id>`), `license` — лицензия ассета:
   *  фиксируются при импорте, чтобы каталог честно показывал происхождение. */
  assets: { id: string; name: string; source?: string; license?: string }[]
  look: SceneLook
  sound: SceneSound
  logic: Graph
}
