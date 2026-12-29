import { isGraphShape } from '../graph/validate'
import { isPolyMesh } from '../mesh/poly-mesh'
import type { SceneDocument, SceneObject } from './types'

export const MAX_SCENE_OBJECTS = 5000
const ID = /^[\w.-]{1,80}$/
const KINDS = new Set(['mesh', 'procedural', 'wall', 'model', 'light', 'sound', 'actor', 'spawn', 'group'])
const MOODS = new Set(['none', 'wasteland', 'shelter', 'ruins', 'threat'])
const SOUNDS = new Set(['fire', 'generator', 'drip', 'wind', 'radio', 'water', 'insects', 'hum', 'machine'])
const COLOR = /^#[0-9a-f]{6}$/i
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const num = (value: unknown, min = -1e5, max = 1e5): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
const vec = (value: unknown) => Array.isArray(value) && value.length === 3 && value.every((item) => num(item))
const text = (value: unknown, max = 160): value is string => typeof value === 'string' && value.length <= max
const unique = (items: readonly { id: string }[]) => new Set(items.map((item) => item.id)).size === items.length

function objectProblem(item: unknown): string | null {
  if (!record(item) || typeof item.id !== 'string' || !ID.test(item.id)) return 'неверный идентификатор'
  if (!text(item.name) || !KINDS.has(item.kind as string)) return 'неизвестный вид объекта'
  if (!vec(item.position) || !vec(item.rotation) || !vec(item.scale) || (item.scale as number[]).some((value) => Math.abs(value) < 1e-4)) return 'неверное положение или масштаб'
  if (item.slots !== undefined && !(Array.isArray(item.slots) && item.slots.length <= 64 && item.slots.every((slot) => text(slot, 80)))) return 'неверные материалы'
  if (item.mass !== undefined && !num(item.mass, 0.01, 1e5)) return 'неверная масса'
  if (item.body !== undefined && !['static', 'dynamic', 'none'].includes(item.body as string)) return 'неверный тип физики'
  if (item.logic !== undefined && !isGraphShape(item.logic)) return 'повреждён граф логики'
  switch (item.kind) {
    case 'mesh': return typeof item.mesh === 'string' ? null : 'нет сетки'
    case 'procedural': return isGraphShape(item.graph) ? null : 'повреждён граф геометрии'
    case 'model': return typeof item.asset === 'string' && ID.test(item.asset) ? null : 'нет файла модели'
    case 'wall': {
      const wall = item.wall
      if (!record(wall) || !num(wall.length, 0.05, 2000) || !num(wall.height, 0.05, 200) || !num(wall.thickness, 0.01, 20) || !Array.isArray(wall.openings) || wall.openings.length > 64) return 'неверная стена'
      return wall.openings.every((o) => record(o) && text(o.id, 80) && ['door', 'window', 'hole'].includes(o.kind as string) && num(o.x) && num(o.y) && num(o.width, 0.05, 2000) && num(o.height, 0.05, 200)) ? null : 'неверный проём'
    }
    case 'light': {
      const light = item.light
      return record(light) && ['point', 'spot'].includes(light.type as string) && COLOR.test(String(light.color)) && num(light.intensity, 0, 1e5) && num(light.range, 0.1, 500) && num(light.angle, 1, 170) && num(light.flicker, 0, 1) ? null : 'неверный свет'
    }
    case 'sound': return record(item.sound) && SOUNDS.has(item.sound.type as string) && num(item.sound.volume, 0, 2) && num(item.sound.radius, 0.5, 500) ? null : 'неверный звук'
    case 'actor': return record(item.actor) && ['enemy', 'npc', 'pickup', 'prop', 'container'].includes(item.actor.kind as string) && text(item.actor.id, 80) ? null : 'неверный персонаж или предмет'
    default: return null
  }
}

/** Причина, по которой документ нельзя открыть, или null. Проверка стоит на границе: файл, память, сеть. */
export function sceneProblem(value: unknown): string | null {
  if (!record(value) || value.format !== 'archon-scene') return 'это не сцена ARCHON'
  if (value.version !== 1) return `версия сцены ${String(value.version)} не поддерживается`
  if (typeof value.id !== 'string' || !ID.test(value.id) || !text(value.name, 120)) return 'неверное имя сцены'
  if (!Array.isArray(value.objects) || value.objects.length > MAX_SCENE_OBJECTS) return 'неверный список объектов'
  for (const item of value.objects) { const problem = objectProblem(item); if (problem) return `«${record(item) ? String(item.name) : '?'}»: ${problem}` }
  const objects = value.objects as SceneObject[]
  if (!unique(objects)) return 'повторяются идентификаторы объектов'
  if (!Array.isArray(value.materials) || value.materials.length > 512 || !value.materials.every((item) => record(item) && typeof item.id === 'string' && ID.test(item.id) && text(item.name) && isGraphShape(item.graph)) || !unique(value.materials)) return 'повреждены материалы'
  if (!record(value.meshes) || !Object.values(value.meshes).every(isPolyMesh)) return 'повреждены сетки'
  const missing = objects.find((item) => item.kind === 'mesh' && !Object.hasOwn(value.meshes as object, item.mesh!))
  if (missing) return `«${missing.name}»: сетка не найдена`
  const byId = new Map(objects.map((item) => [item.id, item]))
  for (const item of objects) {
    let cursor: SceneObject | undefined = item
    for (let depth = 0; cursor?.parent; depth++) { if (depth > 64) return `«${item.name}»: группа вложена сама в себя`; cursor = byId.get(cursor.parent) }
  }
  if (!Array.isArray(value.assets) || !value.assets.every((item) => record(item) && typeof item.id === 'string' && ID.test(item.id) && text(item.name) && (item.source === undefined || text(item.source)) && (item.license === undefined || text(item.license)))) return 'повреждён список моделей'
  const look = value.look
  if (!record(look) || !num(look.time, 0, 24) || !num(look.timeSpeed, 0, 240) || !['exposure', 'sun', 'ambient', 'fog', 'sky', 'storm', 'dust'].every((key) => num(look[key], 0, 20)) || !['sunColor', 'ambientColor', 'fogColor', 'skyColor'].every((key) => COLOR.test(String(look[key])))) return 'неверные настройки мира'
  const water = look.water
  if (water !== undefined && !(record(water) && num(water.level, -500, 500) && num(water.waves, 0, 1) && num(water.clarity, 0.2, 60) && COLOR.test(String(water.shallow)) && COLOR.test(String(water.deep)))) return 'неверные настройки воды'
  const sound = value.sound
  if (!record(sound) || !MOODS.has(sound.mood as string) || !['music', 'wind', 'room'].every((key) => num(sound[key], 0, 2))) return 'неверные настройки звука'
  return isGraphShape(value.logic) ? null : 'повреждён граф логики уровня'
}
export const isSceneDocument = (value: unknown): value is SceneDocument => sceneProblem(value) === null
