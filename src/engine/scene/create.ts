import { boxMesh } from '../mesh/primitives'
import { addToScene, baseObject, emptyScene, presetMaterial, terrainMesh } from './factory'
import { SCENE_EXAMPLES } from './templates/examples'
import { outpostScene } from './templates/outpost'
import type { SceneDocument, SceneObject, Vec3 } from './types'

export { baseObject, DEFAULT_LOOK, DEFAULT_SOUND, DEFAULT_WATER, emptyScene, presetMaterial, sceneIds, terrainMesh, uniqueId } from './factory'

export { SCENE_EXAMPLES, type SceneExample } from './templates/examples'
/** Заготовка или идентификатор примера `example:<id>`. */
export type SceneTemplate = 'empty' | 'terrain' | 'room' | 'outpost' | `example:${string}`
export const SCENE_TEMPLATES: readonly { id: SceneTemplate; name: string; hint: string }[] = [
  { id: 'empty', name: 'Пустая площадка', hint: 'Пол 40 × 40 м, солнце и точка старта' },
  { id: 'terrain', name: 'Открытая местность', hint: 'Холмы 160 × 160 м из песка и камня' },
  { id: 'room', name: 'Помещение', hint: 'Комната 8 × 6 м с дверью, окном и лампой' },
  { id: 'outpost', name: 'Застава — пример', hint: 'Дверь, лифт, прожектор, костёр, противники и музыка на узлах' },
]
export function createScene(id: string, name: string, template: SceneTemplate = 'empty'): SceneDocument {
  if (template === 'outpost') return outpostScene(id, name)
  if (template.startsWith('example:')) {
    const example = SCENE_EXAMPLES.find((item) => `example:${item.id}` === template)
    if (!example) throw new Error(`Нет примера «${template.slice(8)}»`)
    return example.build(id, name)
  }
  const document = emptyScene(id, name)
  addToScene(document, { ...baseObject('spawn', 'Старт игрока', 'spawn', [0, 0, template === 'room' ? 1.6 : 6]) })
  if (template === 'empty') {
    document.materials.push(presetMaterial('concrete'))
    addToScene(document, { ...baseObject('floor', 'Пол', 'mesh', [0, -0.2, 0]), mesh: 'floor', slots: ['concrete'], body: 'static' }, boxMesh(40, 0.2, 40))
  } else if (template === 'terrain') {
    document.materials.push(presetMaterial('sand'), presetMaterial('rock'))
    addToScene(document, { ...baseObject('terrain', 'Рельеф', 'mesh'), mesh: 'terrain', slots: ['sand'], body: 'static' }, terrainMesh())
  } else {
    document.materials.push(presetMaterial('plaster'), presetMaterial('planks'), presetMaterial('concrete'), presetMaterial('painted-metal'), presetMaterial('glass'))
    document.look = { ...document.look, time: 17.2 }
    document.sound = { mood: 'shelter', music: 0.7, wind: 0.2, room: 0.7 }
    addToScene(document, { ...baseObject('floor', 'Пол', 'mesh', [0, -0.2, 0]), mesh: 'floor', slots: ['planks'], body: 'static' }, boxMesh(8.2, 0.2, 6.2))
    addToScene(document, { ...baseObject('ceiling', 'Потолок', 'mesh', [0, 2.8, 0]), mesh: 'ceiling', slots: ['concrete'], body: 'static' }, boxMesh(8.8, 0.2, 6.8))
    addToScene(document, { ...baseObject('ground', 'Земля', 'mesh', [0, -0.4, 0]), mesh: 'ground', slots: ['concrete'], body: 'static' }, boxMesh(60, 0.2, 60))
    const slots = ['plaster', 'painted-metal', 'glass']
    const wall = (wallId: string, title: string, position: Vec3, yaw: number, length: number, openings: NonNullable<SceneObject['wall']>['openings'] = []) =>
      addToScene(document, { ...baseObject(wallId, title, 'wall', position), rotation: [0, yaw, 0], wall: { length, height: 2.8, thickness: 0.2, openings }, slots, body: 'static' })
    wall('wall-north', 'Стена север', [-4.1, 0, -3], 0, 8.2, [{ id: 'window', kind: 'window', x: 2.9, y: 0.9, width: 2.2, height: 1.3 }])
    wall('wall-south', 'Стена юг', [-4.1, 0, 3], 0, 8.2, [{ id: 'door', kind: 'door', x: 3.5, y: 0, width: 1.1, height: 2.15 }])
    wall('wall-west', 'Стена запад', [-4, 0, 2.9], 90, 5.8)
    wall('wall-east', 'Стена восток', [4, 0, 2.9], 90, 5.8)
    addToScene(document, { ...baseObject('lamp', 'Лампа', 'light', [0, 2.6, 0]), light: { type: 'point', color: '#ffcf96', intensity: 14, range: 12, angle: 90, shadow: true, flicker: 0.12 } })
  }
  return document
}
