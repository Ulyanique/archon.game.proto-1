import * as THREE from 'three'
import { HOME_FLOOR_Y, RESIDENTIAL_UPPER_OBSTACLES } from '../../game/home'
import { useGame } from '../../game/store'
import { spawnNpc } from '../actors'
import { Parts, batchStaticAssembly, kitMesh } from '../assemblies'
import { label } from '../assemblies/label'
import { audio } from '../audio'
import { X } from '../ctx'
import { FLOOR_H } from '../hub-layout'
import { addInteract, objs } from '../interact/registry'
import { mat } from '../materials'
import { furnitureMesh } from '../models'

function buildWardenDesk() {
  const p = new Parts()
  const wood = mat('wood')
  const steel = mat('metal')
  const dark = mat('dark')
  p.box('desk-top', wood, [1.06, 0.05, 0.52], [0, 0.96, 0])
  p.box('desk-riser', wood, [1.04, 0.14, 0.16], [0, 1.05, -0.17])
  for (const sx of [-0.47, 0.47]) {
    for (const sz of [-0.21, 0.21]) p.box('desk-leg', steel, [0.05, 0.94, 0.05], [sx, 0.47, sz])
  }
  p.box('ledger-cover', dark, [0.34, 0.025, 0.24], [-0.08, 1.0, 0.04], [0, 0.12, 0])
  p.box('ledger-pages', mat('paper'), [0.31, 0.02, 0.21], [-0.08, 1.015, 0.04], [0, 0.12, 0])
  p.cylinder('ink-cup', steel, 0.032, 0.08, [0.28, 1.02, -0.04])
  p.box('warden-sign', label('ВАХТА · ДОМОВАЯ КНИГА'), [0.68, 0.12, 0.012], [0, 1.48, -0.25])
  batchStaticAssembly(p.g)
  return p.g
}

function buildTableOrderAndLamp() {
  const p = new Parts()
  const steel = mat('metal')
  const dark = mat('dark')
  // Высота столешницы штатного table ≈ 0.78 м
  p.box('order-folder', mat('orange'), [0.3, 0.016, 0.22], [-0.22, 0.79, 0.08], [0, -0.18, 0])
  p.box('order-sheet', mat('paper'), [0.26, 0.012, 0.19], [-0.2, 0.802, 0.09], [0, -0.12, 0])
  p.cylinder('lamp-base', dark, 0.09, 0.03, [0.34, 0.795, -0.14])
  p.cylinder('lamp-stem', steel, 0.015, 0.3, [0.34, 0.95, -0.14], [0.14, 0, 0])
  p.cylinder('lamp-shade', mat('green'), 0.11, 0.1, [0.31, 1.09, -0.09], [0.3, 0, 0])
  p.cylinder('lamp-bulb', mat('amber'), 0.035, 0.04, [0.31, 1.05, -0.08])
  p.cylinder('tea-mug', steel, 0.04, 0.085, [0.1, 0.822, 0.14])
  batchStaticAssembly(p.g)
  return p.g
}

function buildWindowPlant() {
  const p = new Parts()
  const wood = mat('wood')
  const foliage = mat('green')
  p.box('stool-top', wood, [0.34, 0.035, 0.34], [0, 0.34, 0])
  for (const sx of [-0.12, 0.12]) {
    for (const sz of [-0.12, 0.12]) p.box('stool-leg', wood, [0.035, 0.33, 0.035], [sx, 0.165, sz])
  }
  p.cylinder('tin-pot', mat('rust'), 0.11, 0.18, [0, 0.44, 0])
  p.box('leaf-cluster-a', foliage, [0.22, 0.16, 0.08], [0, 0.58, 0], [0.15, 0.4, 0])
  p.box('leaf-cluster-b', foliage, [0.08, 0.18, 0.22], [0, 0.6, 0], [-0.1, 0.3, 0.12])
  batchStaticAssembly(p.g)
  return p.g
}

function buildFloorRug(w: number, d: number, stripeMat: string) {
  const p = new Parts()
  p.box('rug-base', mat('fabric'), [w, 0.01, d], [0, 0.005, 0])
  p.box('rug-stripe-n', mat(stripeMat as any), [w - 0.16, 0.012, 0.12], [0, 0.006, -d / 2 + 0.16])
  p.box('rug-stripe-s', mat(stripeMat as any), [w - 0.16, 0.012, 0.12], [0, 0.006, d / 2 - 0.16])
  batchStaticAssembly(p.g)
  return p.g
}

function buildFloorSigns() {
  const p = new Parts()
  p.box('sign-f1', label('1 ЭТАЖ · ВАХТА И ОБЩАЯ ПЕЧЬ'), [0.64, 0.11, 0.012], [-26.1, 2.15, 29.85], [0, Math.PI / 2, 0])
  p.box('sign-f2', label('2 ЭТАЖ · СЕКЦИЯ ЖИЛЬЦОВ'), [0.64, 0.11, 0.012], [-26.1, FLOOR_H + 2.15, 29.85], [0, Math.PI / 2, 0])
  p.box('sign-f3', label('3 ЭТАЖ · КВАРТИРА 3'), [0.64, 0.11, 0.012], [-26.1, HOME_FLOOR_Y + 2.15, 29.85], [0, Math.PI / 2, 0])
  batchStaticAssembly(p.g)
  return p.g
}

/** Добавляет индивидуальное убранство 1–3 этажей, домовые записи и жильцов Корпуса 2. */
export function spawnResidentialContent(key: string) {
  const O = objs(key)
  const addObj = (obj: THREE.Object3D, x: number, y: number, z: number, ry = 0, name = '') => {
    obj.position.set(x, y, z)
    obj.rotation.y = ry
    if (name) obj.name = name
    X.scene.add(obj)
    O.meshes.push(obj)
    return obj
  }

  // Навигационные таблички этажей у выхода с лестницы
  addObj(buildFloorSigns(), 0, 0, 0, 0, 'res:floor-signs')

  // 1-й этаж: конторка коменданта с Домовой книгой у восточной стены
  addObj(buildWardenDesk(), -18.82, 0, 29.75, -Math.PI / 2, 'res:f1:warden-desk')
  O.cols.push(
    X.phys.staticBox(-18.82, 0.5, 29.75, 0.53, 0.5, 0.26, -Math.PI / 2, {
      kind: 'static',
      surface: 'wood',
    }),
  )
  const ledgerPos = new THREE.Vector3(-18.92, 1.04, 29.75)
  addInteract(key, {
    id: 'home:ledger',
    kind: 'terminal',
    radius: 1.15,
    pos: () => ledgerPos,
    prompt: () => 'Читать: Домовая книга Корпуса 2',
    act: () => {
      audio.sfx('click')
      useGame.setState({ terminal: { id: 'residential_log' } })
    },
  })

  // 2-й этаж: жилая секция соседей (вторая койка, двухсекционный шкаф, ящик монтёра, умывальник, половик)
  const bed2 = furnitureMesh('bed')
  if (bed2) addObj(bed2, -23.8, FLOOR_H, 22.6, 0, 'res:f2:bed2')
  const lockers2 = furnitureMesh('lockerbank')
  if (lockers2) addObj(lockers2, -18.82, FLOOR_H, 25.8, -Math.PI / 2, 'res:f2:lockers')
  addObj(kitMesh('partsBin', 1), -18.9, FLOOR_H, 28.1, -Math.PI / 2, 'res:f2:parts')
  addObj(kitMesh('sink', 0), -20.2, FLOOR_H, 30.05, Math.PI, 'res:f2:sink')
  addObj(buildFloorRug(2.1, 1.3, 'rust'), -22.2, FLOOR_H + 0.004, 25.2, 0, 'res:f2:rug')

  // 3-й этаж: личная квартира игрока (шкаф, умывальник, коврик, цветок у окна, лампа и Ордер №3-В на столе)
  const lockers3 = furnitureMesh('lockerbank')
  if (lockers3) addObj(lockers3, -18.82, HOME_FLOOR_Y, 27.9, -Math.PI / 2, 'res:f3:lockers')
  addObj(kitMesh('sink', 1), -20.2, HOME_FLOOR_Y, 30.05, Math.PI, 'res:f3:sink')
  addObj(buildWindowPlant(), -19.05, HOME_FLOOR_Y, 29.95, Math.PI, 'res:f3:plant')
  addObj(buildFloorRug(2.4, 1.45, 'orange'), -21.8, HOME_FLOOR_Y + 0.004, 25.6, 0, 'res:f3:rug')
  addObj(buildTableOrderAndLamp(), -24.4, HOME_FLOOR_Y, 27.6, 0, 'res:f3:table-order')

  const orderPos = new THREE.Vector3(-24.6, HOME_FLOOR_Y + 0.88, 27.68)
  addInteract(key, {
    id: 'home:order',
    kind: 'terminal',
    radius: 1.15,
    pos: () => orderPos,
    prompt: () => 'Читать: Ордер постоя №3-В и заметки',
    act: () => {
      audio.sfx('click')
      useGame.setState({ terminal: { id: 'home_order' } })
    },
  })

  // Коллайдеры верхних этажей из единого реестра RESIDENTIAL_UPPER_OBSTACLES
  for (const item of RESIDENTIAL_UPPER_OBSTACLES) {
    O.cols.push(
      X.phys.staticBox(item.x, item.floorY + item.sy / 2, item.z, item.sx / 2, item.sy / 2, item.sz / 2, item.ry, {
        kind: 'static',
        surface: 'metal',
      }),
    )
  }

  // Именные жильцы Корпуса 2 (Марта в холле 1-го этажа, Ян в секции 2-го этажа)
  if (!X.actors.some((a) => a.id === 'npc:marta')) {
    spawnNpc({ id: 'npc:marta', k: 'npc', npc: 'marta', x: -20.6, y: 0, z: 29.4 }, key)
  }
  if (!X.actors.some((a) => a.id === 'npc:yan')) {
    spawnNpc({ id: 'npc:yan', k: 'npc', npc: 'yan', x: -20.6, y: FLOOR_H, z: 27.8 }, key)
  }
}
