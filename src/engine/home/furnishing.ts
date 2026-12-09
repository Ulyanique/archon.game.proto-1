import * as THREE from 'three'
import { HOME_BED, HOME_FLOOR_Y, HOME_STAIRWELL_WALL_X, RESIDENTIAL_UPPER_OBSTACLES } from '../../game/home'
import { useGame } from '../../game/store'
import { spawnNpc } from '../actors'
import { Parts, batchStaticAssembly, kitMesh } from '../assemblies'
import { label } from '../assemblies/label'
import { linen } from '../assemblies/resources'
import { audio } from '../audio'
import { X } from '../ctx'
import { FLOOR_H } from '../hub-layout'
import { addInteract, objs } from '../interact/registry'
import { mat } from '../materials'
import { furnitureMesh } from '../models'
import {
  buildApartmentUtilities,
  buildBedDetails,
  buildBedroomStorageDetails,
  buildStoveDetails,
} from './apartment-details'
import {
  buildBathroomFixtures,
  buildEntryMirrorAndSwitch,
  buildEntrywayUnit,
  buildKitchenUnit,
  buildLandingMeterBox,
  buildLivingSofaAndTable,
  buildTableOrderProps,
  buildWindowCurtains,
} from './apartment-props'
import {
  buildHearthFuelSet,
  buildLobbyMailboxes,
  buildSecondFloorDetails,
  buildWardenNoticeBoard,
} from './stairwell-props'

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
  p.box('ledger-pages', linen, [0.31, 0.02, 0.21], [-0.08, 1.015, 0.04], [0, 0.12, 0])
  p.cylinder('ink-cup', steel, 0.032, 0.08, [0.28, 1.02, -0.04])
  p.box('warden-sign', label('ВАХТА · ДОМОВАЯ КНИГА'), [0.68, 0.12, 0.012], [0, 1.48, -0.25])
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
  p.box('rug-base', mat('cloth'), [w, 0.01, d], [0, 0.005, 0])
  p.box('rug-stripe-n', mat(stripeMat as any), [w - 0.16, 0.012, 0.12], [0, 0.006, -d / 2 + 0.16])
  p.box('rug-stripe-s', mat(stripeMat as any), [w - 0.16, 0.012, 0.12], [0, 0.006, d / 2 - 0.16])
  batchStaticAssembly(p.g)
  return p.g
}

function buildFloorSigns() {
  const p = new Parts()
  const wallFace = HOME_STAIRWELL_WALL_X - 0.105
  p.box('sign-f1', label('1 ЭТАЖ · ВАХТА И ОБЩАЯ ПЕЧЬ'), [0.64, 0.11, 0.012], [-26.1, 2.15, 29.85], [0, Math.PI / 2, 0])
  p.box('sign-f2', label('2 ЭТАЖ · СЕКЦИЯ ЖИЛЬЦОВ'), [0.64, 0.11, 0.012], [wallFace, FLOOR_H + 2.28, 25.1], [0, -Math.PI / 2, 0])
  p.box('sign-f3', label('3 ЭТАЖ · КВАРТИРА №3'), [0.64, 0.11, 0.012], [wallFace, HOME_FLOOR_Y + 2.28, 27.65], [0, -Math.PI / 2, 0])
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

  // Навигационные таблички этажей в подъезде у выхода с лестниц
  addObj(buildFloorSigns(), 0, 0, 0, 0, 'res:floor-signs')

  // 1-й этаж: конторка коменданта с Домовой книгой, почтовые ящики и доска объявлений на глухих простенках, дровница у печи
  addObj(buildWardenDesk(), -18.82, 0, 29.75, -Math.PI / 2, 'res:f1:warden-desk')
  addObj(buildLobbyMailboxes(), -19.72, 0, 30.76, Math.PI, 'res:f1:mailboxes')
  addObj(buildWardenNoticeBoard(), -18.23, 0, 26.0, -Math.PI / 2, 'res:f1:notice-board')
  addObj(buildHearthFuelSet(), -23.6, 0, 21.52, 0, 'res:f1:hearth-fuel')
  addObj(buildFloorRug(1.9, 1.1, 'dark'), -24.0, 0.004, 29.95, 0, 'res:f1:entry-mat')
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

  // 2-й этаж: жилая секция соседей за входной дверью «СЕКЦИЯ 2» + щиток и огнетушитель на площадке
  const f2Floor = FLOOR_H + 0.012
  const bed2 = furnitureMesh('bed')
  if (bed2) addObj(bed2, -19.25, f2Floor, 23.65, -Math.PI / 2, 'res:f2:bed2')
  const lockers2 = furnitureMesh('lockerbank')
  if (lockers2) addObj(lockers2, -23.84, f2Floor, 27.8, Math.PI / 2, 'res:f2:lockers')
  addObj(kitMesh('partsBin', 1), -18.62, f2Floor, 26.75, -Math.PI / 2, 'res:f2:parts')
  addObj(kitMesh('sink', 0), -23.1, f2Floor, 30.35, Math.PI, 'res:f2:sink')
  addObj(buildFloorRug(2.1, 1.4, 'rust'), -21.0, FLOOR_H + 0.015, 24.8, 0, 'res:f2:rug')
  addObj(buildFloorRug(0.68, 0.96, 'dark'), HOME_STAIRWELL_WALL_X - 0.5, FLOOR_H + 0.004, 24.0, 0, 'res:f2:landing-mat')
  addObj(buildSecondFloorDetails(), 0, 0, 0, 0, 'res:f2:details')

  // 3-й этаж: Квартира №3 игрока (прихожая, кухня, санузел, спальня и гостиная) + щиток в подъезде
  const f3Floor = HOME_FLOOR_Y + 0.012

  // Лестничная площадка у входа в Квартиру №3: электрощиток со счётчиком, звонок и уличный половик
  addObj(buildLandingMeterBox(), HOME_STAIRWELL_WALL_X - 0.1, HOME_FLOOR_Y, 28.7, -Math.PI / 2, 'res:f3:landing-meter')
  addObj(buildFloorRug(0.68, 0.96, 'dark'), HOME_STAIRWELL_WALL_X - 0.5, HOME_FLOOR_Y + 0.004, 29.8, 0, 'res:f3:landing-mat')

  // Прихожая внутри квартиры: вешалка с курткой, обувница с ботинками, зеркало, выключатель и коврик
  addObj(buildEntrywayUnit(), -22.95, f3Floor, 30.56, Math.PI, 'res:f3:entryway')
  addObj(buildEntryMirrorAndSwitch(), HOME_STAIRWELL_WALL_X + 0.11, f3Floor, 28.45, Math.PI / 2, 'res:f3:entry-mirror')
  addObj(buildFloorRug(0.76, 1.08, 'rust'), -23.55, HOME_FLOOR_Y + 0.015, 29.8, 0, 'res:f3:entry-mat')

  // Кухня-столовая: холодильник, тумба-мойка, навесной шкафчик, вытяжка, детализация плиты и Ордер №3-В на столе
  addObj(buildKitchenUnit(), -23.82, f3Floor, 25.68, Math.PI / 2, 'res:f3:kitchen')
  addObj(buildStoveDetails(), -23.76, HOME_FLOOR_Y, 26.86, Math.PI / 2, 'res:f3:stove-details')
  addObj(buildTableOrderProps(), -22.05, f3Floor, 26.55, Math.PI / 2, 'res:f3:table-order')

  // Санузел за межкомнатной дверью: стояк и разводка труб, унитаз, душ, умывальник, зеркало и плафон
  addObj(buildBathroomFixtures(), -23.07, HOME_FLOOR_Y + 0.014, 22.6, 0, 'res:f3:bathroom')
  addObj(kitMesh('sink', 1), -22.28, HOME_FLOOR_Y + 0.014, 23.18, -Math.PI / 2, 'res:f3:sink')
  addObj(kitMesh('bulkhead', 0), -23.07, HOME_FLOOR_Y + 3.08, 22.65, 0, 'res:f3:bath-light')

  // Спальня, гостиная и инженерные сети: платяной шкаф, стеллаж, постель, цветок, ковёр, диван, стояки отопления и часы
  const lockers3 = furnitureMesh('lockerbank')
  if (lockers3) addObj(lockers3, -21.58, f3Floor, 22.55, Math.PI / 2, 'res:f3:lockers')
  addObj(buildBedDetails(), HOME_BED.x, HOME_FLOOR_Y, HOME_BED.z, HOME_BED.ry, 'res:f3:bed-details')
  addObj(buildBedroomStorageDetails(), 0, HOME_FLOOR_Y, 0, 0, 'res:f3:storage-details')
  addObj(buildApartmentUtilities(), 0, HOME_FLOOR_Y, 0, 0, 'res:f3:utilities')
  addObj(buildWindowPlant(), -20.22, f3Floor, 21.58, 0, 'res:f3:plant')
  addObj(buildFloorRug(2.3, 3.0, 'orange'), -20.55, HOME_FLOOR_Y + 0.015, 27.35, 0, 'res:f3:rug')
  addObj(buildLivingSofaAndTable(), -19.32, f3Floor, 30.32, Math.PI, 'res:f3:sofa')

  const curtainsGroup = new THREE.Group()
  curtainsGroup.name = 'res:f3:curtains'
  for (const [wx, wz, wry] of [
    [-20.88, 21.24, 0],
    [-21.4, 30.76, Math.PI],
    [-18.24, 23.4, -Math.PI / 2],
    [-18.24, 28.6, -Math.PI / 2],
  ] as const) {
    const c = buildWindowCurtains(1.5)
    c.position.set(wx, HOME_FLOOR_Y, wz)
    c.rotation.y = wry
    curtainsGroup.add(c)
  }
  X.scene.add(curtainsGroup)
  O.meshes.push(curtainsGroup)

  const orderPos = new THREE.Vector3(-21.91, HOME_FLOOR_Y + 0.84, 26.33)
  addInteract(key, {
    id: 'home:order',
    kind: 'terminal',
    radius: 1.25,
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
        surface: item.surface ?? 'metal',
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
