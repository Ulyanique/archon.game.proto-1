import * as THREE from 'three'
import { HOME_BED, HOME_FLOOR_Y, HOME_STAIRWELL_WALL_X, RESIDENTIAL_UPPER_OBSTACLES } from '../../game/home'
import { G, useGame } from '../../game/store'
import { spawnNpc } from '../actors'
import { kitMesh } from '../assemblies'
import { audio } from '../audio'
import { X } from '../ctx'
import { FLOOR_H } from '../hub-layout'
import { addInteract, objs } from '../interact/registry'
import { buildFloorRug, buildFloorSigns, buildWardenDesk, buildWindowPlant } from './residential-objects'
import { mat } from '../materials'
import { furnitureMesh } from '../models'
import {
  buildApartmentUtilities,
  buildApartmentWindowOdds,
  buildBedDetails,
  buildBedroomStorageDetails,
  buildDiningChairDress,
  buildJanBenchDetails,
  buildMartaBedDetails,
  buildStoveDetails,
  buildTominListeningShelf,
} from './details'
import {
  buildBathroomFixtures,
  buildEntryMirrorAndSwitch,
  buildEntrywayUnit,
  buildKitchenUnit,
  buildLandingMeterBox,
  buildLivingSofaAndTable,
  buildTableOrderProps,
  buildWindowCurtains,
} from './props'
import {
  buildHearthFuelSet,
  buildLobbyFinish,
  buildLobbyMailboxes,
  buildResidentialRiser,
  buildSecondFloorDetails,
  buildStairwellBulkhead,
  buildWardenNoticeBoard,
  buildWardenParcel,
} from './stairwell'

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
  addObj(buildWardenParcel(), -19.25, 0, 29.72, 0, 'res:f1:warden-parcel')
  addObj(buildLobbyFinish(), 0, 0, 0, 0, 'res:f1:lobby-finish')
  addObj(buildResidentialRiser(), 0, 0, 0, 0, 'res:f1:main-switchboard')
  for (const [x, y, z] of [[-29.61, 2.63, 29.35], [-29.61, 5.83, 25.55], [-29.61, 9.0, 29.3]] as const) {
    const bulkhead = buildStairwellBulkhead()
    addObj(bulkhead, x, y, z, 0, `res:stairwell:bulkhead:${y}`)
    const glow = new THREE.PointLight(0xffd39a, 3.2, 4, 2)
    glow.position.set(x + 0.22, y, z)
    bulkhead.add(glow)
  }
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
  const f2Curtains = new THREE.Group()
  f2Curtains.name = 'res:f2:curtains'
  for (const [wx, wz, ry] of [[-20.88, 21.24, 0], [-21.4, 30.76, Math.PI], [-18.24, 23.4, -Math.PI / 2], [-18.24, 28.6, -Math.PI / 2]] as const) {
    const curtain = buildWindowCurtains(1.4)
    curtain.scale.y = 0.62
    curtain.position.set(wx, f2Floor + 0.84, wz)
    curtain.rotation.y = ry
    f2Curtains.add(curtain)
  }
  X.scene.add(f2Curtains)
  O.meshes.push(f2Curtains)
  addObj(buildJanBenchDetails(), -22.05, f2Floor, 27.4, Math.PI / 2, 'res:f2:jan-workbench')
  addObj(buildMartaBedDetails(), -19.25, f2Floor, 25.45, -Math.PI / 2, 'res:f2:marta-bed-details')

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
  addObj(buildDiningChairDress(), -22.05, f3Floor, 25.56, 0, 'res:f3:chair-dress-a')
  addObj(buildDiningChairDress(), -22.05, f3Floor, 27.54, Math.PI, 'res:f3:chair-dress-b')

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
  addObj(buildApartmentWindowOdds(), 0, 0, 0, 0, 'res:f3:window-odds')
  addObj(buildTominListeningShelf(), 0, HOME_FLOOR_Y, 0, 0, 'res:f3:tomin-listening-shelf')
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

  const switchPos = new THREE.Vector3(HOME_STAIRWELL_WALL_X + 0.11, HOME_FLOOR_Y + 1.02, 28.87)
  addInteract(key, {
    id: 'home:switch', kind: 'device', radius: 1.05, pos: () => switchPos,
    prompt: () => G().flags.home_lights_off ? 'Включить свет в квартире' : 'Выключить свет в квартире',
    act: () => {
      const off = !G().flags.home_lights_off
      useGame.setState({ flags: { ...G().flags, home_lights_off: off } })
      X.world.setCircuitEnabled('home:lights', !off)
      audio.sfx('click')
      G().note(off ? 'Две потолочные лампы погасли' : 'Потолочные лампы включены', 'info')
    },
  })

  const radioGlow = new THREE.PointLight(0x9bd6ff, 0, 4.2, 2)
  radioGlow.position.set(-18.47, HOME_FLOOR_Y + 0.73, 29.58)
  radioGlow.name = 'res:f3:radio-glow'
  X.scene.add(radioGlow)
  O.meshes.push(radioGlow)
  const radioDialMat = mat('green').clone() as THREE.MeshStandardMaterial
  radioDialMat.emissiveIntensity = 0
  const radioDial = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.012), radioDialMat)
  radioDial.position.set(-18.47, HOME_FLOOR_Y + 0.71, 29.595)
  radioDial.geometry.userData.ownedAssemblyGeometry = true
  radioDialMat.userData.ownedAssemblyMaterial = true
  radioDial.name = 'res:f3:radio-dial'
  X.scene.add(radioDial)
  O.meshes.push(radioDial)
  const radioPos = new THREE.Vector3(-18.47, HOME_FLOOR_Y + 0.73, 29.58)
  const radioModes = ['Выключено', 'Маяк «Приёмной-9»', 'Метеосводка котловины', 'Восточная несущая «Объекта К»']
  const syncRadio = () => {
    const mode = Number(G().flags['home:radio'] ?? 0)
    const powered = mode > 0 && (mode !== 1 || (G().flags.power ?? 0.35) > 0.04)
    radioGlow.intensity = powered ? (mode === 3 ? 0.7 : 0.42) : 0
    radioGlow.color.setHex(mode === 3 ? 0xff8b55 : 0x9bd6ff)
    radioDialMat.emissiveIntensity = powered ? 1.4 : 0
    radioDialMat.color.set(powered ? (mode === 3 ? '#e18456' : '#9bd6ff') : '#34423a')
    radioDialMat.needsUpdate = true
  }
  syncRadio()
  addInteract(key, {
    id: 'home:radio', kind: 'device', radius: 1.2, pos: () => radioPos,
    prompt: () => `Радиоприёмник · ${radioModes[Number(G().flags['home:radio'] ?? 0) % radioModes.length]}`,
    act: () => {
      const mode = (Number(G().flags['home:radio'] ?? 0) + 1) % radioModes.length
      useGame.setState({ flags: { ...G().flags, 'home:radio': mode } })
      syncRadio()
      audio.sfx('click')
      const message = mode === 0 ? 'Радиоприёмник выключен' : mode === 1 && (G().flags.power ?? 0.35) <= 0.04
        ? '«Маяк» молчит: основное питание отключено' : `Настроено: ${radioModes[mode]}`
      G().note(message, mode === 0 ? 'info' : 'good')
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
