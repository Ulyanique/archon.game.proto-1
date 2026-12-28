import * as THREE from 'three'
import { ENEMIES, WEAPONS } from '../src/game/data'
import { NPC_LOOKS } from '../src/engine/models/actors/looks'
import { NPCS } from '../src/game/story'

export type RuntimeModelCategory = 'vehicle' | 'actor' | 'weapon' | 'furniture' | 'device' | 'prop'
export interface RuntimeModelPreviewInfo { id: string; label: string; category: RuntimeModelCategory }
export interface LoadedRuntimeModelPreview { root: import('three').Object3D; release?: () => void }

const furnitureModels: Array<[string, string]> = [
  ['table', 'Стол'], ['chair', 'Стул'], ['shelf', 'Стеллаж'], ['bed', 'Кровать'], ['lockerbank', 'Шкафчик'],
  ['desk', 'Рабочий стол'], ['cratebox', 'Ящик'], ['stove', 'Печь'], ['barrelfire', 'Бочка-костёр'],
]
const deviceModels: Array<[string, string]> = [
  ['generator', 'Генератор'], ['jobs', 'Доска работ'], ['vending', 'Торговый автомат'], ['medstation', 'Медстанция'],
  ['intercom', 'Переговорное устройство'], ['breaker_ext', 'Внешний щит'], ['breaker_main', 'Главный рубильник'], ['router', 'Маршрутизатор питания'],
]
const pickupModels: Array<[string, string]> = [
  ['weapon', 'Оружие'], ['ammo', 'Боеприпасы'], ['medicine', 'Медицина'], ['food', 'Еда'], ['water', 'Вода'],
  ['component', 'Компоненты'], ['electronics', 'Электроника'], ['document', 'Документы'], ['artifact', 'Артефакт'],
  ['key', 'Ключ'], ['quest', 'Квестовый предмет'], ['tool', 'Инструмент'], ['armor', 'Броня'], ['clothes', 'Одежда'],
]

export const GAME_MODEL_PREVIEWS: RuntimeModelPreviewInfo[] = [
  { id: 'vehicle:buggy', label: 'Багги · игровой runtime', category: 'vehicle' },
  { id: 'vehicle:boat', label: 'Лодка · игровой runtime', category: 'vehicle' },
  ...Object.values(ENEMIES).map((enemy) => ({ id: `actor:${enemy.id}`, label: enemy.name, category: 'actor' as const })),
  ...Object.values(NPCS).map((npc) => ({ id: `npc:${npc.id}`, label: npc.name, category: 'actor' as const })),
  ...Object.values(WEAPONS).map((weapon) => ({ id: `weapon:${weapon.id}`, label: weapon.name, category: 'weapon' as const })),
  ...furnitureModels.map(([id, label]) => ({ id: `furniture:${id}`, label, category: 'furniture' as const })),
  ...deviceModels.map(([id, label]) => ({ id: `device:${id}`, label, category: 'device' as const })),
  ...[
    ['door', 'Дверь'], ['locker', 'Запираемый шкаф'], ['terminal', 'Терминал'], ['lift-gate', 'Подъёмные ворота'],
    ...pickupModels.map(([id, label]) => [`pickup:${id}`, `Подбор · ${label}`] as [string, string]),
    ['barrel:fuel', 'Бочка · топливо'], ['barrel:rad', 'Бочка · радиоактивная'],
    ['crate:rust', 'Ящик · ржавый'], ['crate:mil', 'Ящик · армейский'],
  ].map(([id, label]) => ({ id: `prop:${id}`, label, category: 'prop' as const })),
]

export const runtimeModelPreviewInfo = new Map(GAME_MODEL_PREVIEWS.map((asset) => [asset.id, asset]))

export async function loadRuntimeModelPreview(id: string): Promise<LoadedRuntimeModelPreview> {
  if (id === 'vehicle:buggy') {
    const { buggyModel } = await import('../src/engine/vehicles/buggy/model')
    const model = buggyModel()
    return { root: model.group, release: model.dispose }
  }
  if (id === 'vehicle:boat') {
    const { boatModel } = await import('../src/engine/vehicles/boat/model')
    const model = boatModel()
    return { root: model.group, release: model.dispose }
  }
  if (id.startsWith('actor:')) {
    const enemy = ENEMIES[id.slice('actor:'.length)]
    if (!enemy) throw new Error(`Неизвестная игровая модель: ${id}`)
    const { enemyModel } = await import('../src/engine/actors/spawning/enemy-model')
    const model = enemyModel(enemy)
    return { root: model.group }
  }
  if (id.startsWith('npc:')) {
    const npc = NPCS[id.slice('npc:'.length)]
    if (!npc) throw new Error(`Неизвестная игровая модель: ${id}`)
    const { humanoid } = await import('../src/engine/models/actors/humanoid')
    const accent = `#${new THREE.Color(npc.color).multiplyScalar(1.5).getHexString()}`
    const model = humanoid({ color: npc.color, accent, skin: npc.skin, scale: npc.scale ?? 1, robot: npc.robot, who: npc.id, look: NPC_LOOKS[npc.id] })
    return { root: model.group }
  }
  if (id.startsWith('weapon:')) {
    const weapon = WEAPONS[id.slice('weapon:'.length)]
    if (!weapon) throw new Error(`Неизвестная игровая модель: ${id}`)
    const [{ weaponModel }, { disposeWeaponModel }] = await Promise.all([
      import('../src/engine/models/weapons/model'),
      import('../src/engine/models/weapons/batching'),
    ])
    const model = weaponModel(weapon)
    return { root: model.group, release: () => disposeWeaponModel(model.group) }
  }
  if (id.startsWith('furniture:')) {
    const { furnitureMesh } = await import('../src/engine/models/furniture')
    const model = furnitureMesh(id.slice('furniture:'.length))
    if (model) return { root: model }
  }
  if (id.startsWith('device:')) {
    const { deviceMesh } = await import('../src/engine/models/devices')
    const model = deviceMesh(id.slice('device:'.length))
    if (model.light && !model.light.parent) model.g.add(model.light)
    return { root: model.g }
  }
  if (id.startsWith('prop:')) {
    const key = id.slice('prop:'.length)
    if (key.startsWith('pickup:')) {
      const { pickupMesh } = await import('../src/engine/models/props/pickup')
      return { root: pickupMesh(key.slice('pickup:'.length)) }
    }
    if (key.startsWith('barrel:')) {
      const { barrelMesh } = await import('../src/engine/models/props/barrel')
      return { root: barrelMesh(key.slice('barrel:'.length)) }
    }
    if (key.startsWith('crate:')) {
      const { crateMesh } = await import('../src/engine/models/props/crate')
      return { root: crateMesh(1, key.slice('crate:'.length)) }
    }
    if (key === 'door') {
      const { doorMesh } = await import('../src/engine/models/props/door')
      return { root: doorMesh(1.2, 2.2) }
    }
    if (key === 'locker') {
      const { lockerMesh } = await import('../src/engine/models/props/locker')
      return { root: lockerMesh() }
    }
    if (key === 'terminal') {
      const { terminalMesh } = await import('../src/engine/models/props/terminal')
      return { root: terminalMesh().g }
    }
    if (key === 'lift-gate') {
      const { liftGateMesh } = await import('../src/engine/models/props/lift-gate')
      return { root: liftGateMesh(2.4, 2.2) }
    }
  }
  throw new Error(`Неизвестная игровая модель: ${id}`)
}
