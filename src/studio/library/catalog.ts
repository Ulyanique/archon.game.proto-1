import type * as THREE from 'three'
import type { Graph } from '../../engine/graph/types'
import { MATERIAL_PRESETS } from '../../engine/material-graph/presets'
import type { PolyMesh } from '../../engine/mesh/poly-mesh'
import { archMesh, boxMesh, coneMesh, cylinderMesh, planeMesh, prismMesh, sphereMesh, stairsMesh, torusMesh, tubeMesh, wedgeMesh } from '../../engine/mesh/primitives'
import { SOUND_NAMES } from '../../engine/scene-audio/emitter'
import { baseObject, terrainMesh } from '../../engine/scene/create'
import type { LightShape, SoundKind } from '../../engine/scene/types'
import { GAME_MODEL_PREVIEWS, loadRuntimeModelPreview } from '../../../tools/level-editor-model-catalog'
import { newProcedural, type NewObject } from '../state/commands'
import { ACTORS, loadActorModel } from './actors'

export type LibraryTab = 'shapes' | 'materials' | 'lights' | 'actors' | 'game' | 'project'
export const LIBRARY_TABS: readonly { id: LibraryTab; name: string }[] = [
  { id: 'shapes', name: 'Формы' }, { id: 'materials', name: 'Материалы' }, { id: 'lights', name: 'Свет, звук' }, { id: 'actors', name: 'Персонажи' }, { id: 'game', name: 'Модели' }, { id: 'project', name: 'Импорт' },
]
/** Чем показать элемент: сеткой, материалом или готовой моделью. */
export type Preview = { mesh: PolyMesh } | { graph: Graph } | { load: () => Promise<THREE.Object3D> } | { swatch: string } | null
export interface LibraryItem {
  id: string
  tab: LibraryTab
  name: string
  /** Строка происхождения под именем (источник и лицензия ассета), если известна. */
  caption?: string
  group?: string
  tags?: string
  preview: Preview
  /** Материал назначается на грань или объект, остальное ставится в сцену. */
  material?: string
  make?: () => NewObject | Promise<NewObject | null>
}

const shape = (id: string, name: string, tags: string, mesh: PolyMesh, body: 'static' | 'dynamic' = 'static', material = 'concrete'): LibraryItem =>
  ({ id: `shape:${id}`, tab: 'shapes', name, tags, preview: { mesh }, make: () => ({ object: { ...baseObject('', name, 'mesh'), slots: [material], body }, mesh, presets: [material] }) })
const smooth = (mesh: PolyMesh): PolyMesh => ({ ...mesh, smooth: 40 })
const hexagon = Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * 0.5, Math.sin((i * Math.PI) / 3) * 0.5] as [number, number])

const light = (id: string, name: string, value: Partial<LightShape>): LibraryItem => {
  const shape: LightShape = { type: 'point', color: '#ffcf96', intensity: 12, range: 12, angle: 60, shadow: true, flicker: 0, ...value }
  return { id: `light:${id}`, tab: 'lights', group: 'Свет', name, preview: { swatch: shape.color }, make: () => ({ object: { ...baseObject('', name, 'light'), light: shape } }) }
}

export const LIBRARY: readonly LibraryItem[] = [
  shape('box', 'Куб', 'box блок', boxMesh()),
  shape('slab', 'Плита', 'пол платформа', boxMesh(4, 0.2, 4)),
  shape('column', 'Колонна', 'столб', boxMesh(0.4, 3, 0.4)),
  shape('cylinder', 'Цилиндр', 'труба бочка', smooth(cylinderMesh())),
  shape('cone', 'Конус', 'cone', smooth(coneMesh())),
  shape('sphere', 'Сфера', 'шар ball', smooth(sphereMesh())),
  shape('tube', 'Труба', 'кольцо', smooth(tubeMesh())),
  shape('torus', 'Тор', 'бублик кольцо', smooth(torusMesh())),
  shape('prism', 'Призма', 'шестигранник', prismMesh(hexagon, 1)),
  shape('wedge', 'Клин', 'пандус рампа скат', wedgeMesh(2, 1, 3)),
  shape('stairs', 'Лестница', 'ступени', stairsMesh()),
  shape('arch', 'Арка', 'проход', archMesh()),
  shape('plane', 'Плоскость', 'сетка', planeMesh(4, 4, 4, 4)),
  shape('terrain', 'Рельеф', 'земля холмы', terrainMesh(80, 40, 5, 6), 'static', 'sand'),
  shape('crate', 'Физический ящик', 'dynamic предмет', boxMesh(0.6, 0.6, 0.6), 'dynamic', 'planks'),
  { id: 'shape:wall', tab: 'shapes', name: 'Стена', tags: 'wall перегородка', preview: { mesh: boxMesh(3, 2.8, 0.2) }, make: () => ({ object: { ...baseObject('', 'Стена', 'wall'), wall: { length: 4, height: 2.8, thickness: 0.2, openings: [] }, slots: ['plaster', 'painted-metal', 'glass'], body: 'static' }, presets: ['plaster', 'painted-metal', 'glass'] }) },
  { id: 'shape:procedural', tab: 'shapes', name: 'Генератор', tags: 'узлы nodes процедурный blueprint', preview: { mesh: stairsMesh(1, 1, 1, 4) }, make: newProcedural },
  { id: 'shape:group', tab: 'shapes', name: 'Пустая группа', tags: 'pivot папка', preview: null, make: () => ({ object: baseObject('', 'Группа', 'group') }) },
  { id: 'shape:spawn', tab: 'shapes', name: 'Старт игрока', tags: 'spawn начало', preview: null, make: () => ({ object: baseObject('', 'Старт игрока', 'spawn') }) },
  ...MATERIAL_PRESETS.map((item): LibraryItem => ({ id: `material:${item.id}`, tab: 'materials', name: item.name, tags: item.tags, preview: { graph: item.graph }, material: item.id })),
  light('warm', 'Лампа тёплая', {}),
  light('cold', 'Лампа дневная', { color: '#dbe9ff', intensity: 18, range: 14 }),
  light('spot', 'Прожектор', { type: 'spot', color: '#fff1d6', intensity: 60, range: 24, angle: 55 }),
  light('fire', 'Огонь', { color: '#ff8a3d', intensity: 16, range: 10, flicker: 0.55 }),
  light('alarm', 'Аварийная лампа', { color: '#ff3b2f', intensity: 10, range: 10, flicker: 0.2 }),
  light('faulty', 'Неисправная лампа', { color: '#cfe6ff', intensity: 14, range: 11, flicker: 0.9 }),
  ...(Object.entries(SOUND_NAMES) as [SoundKind, string][]).map(([type, name]): LibraryItem => ({ id: `sound:${type}`, tab: 'lights', group: 'Звук', name, tags: 'звук sound', preview: null, make: () => ({ object: { ...baseObject('', name, 'sound'), sound: { type, volume: 0.7, radius: 12, enabled: true } } }) })),
  ...ACTORS.map((item): LibraryItem => ({ id: `actor:${item.actor.kind}:${item.actor.id}`, tab: 'actors', name: item.name, group: item.group, tags: item.actor.id, preview: { load: () => loadActorModel(item.actor) }, make: () => ({ object: { ...baseObject('', item.name, 'actor'), actor: item.actor } }) })),
  ...GAME_MODEL_PREVIEWS.map((item): LibraryItem => ({
    id: `game:${item.id}`, tab: 'game', name: item.label.replace(' · игровой runtime', ''), tags: item.id, preview: { load: async () => (await loadRuntimeModelPreview(item.id)).root },
    make: async () => { const { adoptGameModel } = await import('../import/import-model'); return adoptGameModel(item.id, item.label.replace(' · игровой runtime', '')) },
  })),
]
export const libraryItem = (id: string) => LIBRARY.find((item) => item.id === id)
export const searchLibrary = (query: string, tab: LibraryTab) => {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  return LIBRARY.filter((item) => (words.length ? words.every((word) => `${item.name} ${item.group ?? ''} ${item.tags ?? ''}`.toLowerCase().includes(word)) : item.tab === tab))
}
