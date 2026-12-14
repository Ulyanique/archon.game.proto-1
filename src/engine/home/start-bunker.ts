import * as THREE from 'three'
import { BUNKER_BED, BUNKER_FLOOR_Y, BUNKER_STASH } from '../../game/home'
import { G, useGame } from '../../game/store'
import { audio } from '../audio'
import { X } from '../ctx'
import { addInteract } from '../interact/registry'
import { mat } from '../materials'
import { label } from '../assemblies/label'
import { buildBedDetails } from './details'
import { buildBathroomFixtures, buildKitchenUnit } from './props'
import { buildPersonalStashBox } from './fixtures/personal-stash'
import { createHomeShowerFlow, updateHomeShowerFlow } from './fixtures/shower-flow'
import type { objs } from '../interact/registry'
type ChunkObjects = ReturnType<typeof objs>

const FLOOR = BUNKER_FLOOR_Y
const WALL_TOP = 3.12
const ROOM_X0 = 2
const ROOM_X1 = 20
const ROOM_Z0 = 0
const ROOM_Z1 = 18
const HALL_Z0 = 7.3
const HALL_Z1 = 9.5
let bunkerShowerFlow: THREE.Group | null = null
let bunkerVentRotors: THREE.Group[] = []

export function updateStartBunkerEffects() {
  if (!X.scene.getObjectByName('bunker:architecture')) {
    bunkerShowerFlow = null
    bunkerVentRotors = []
    return
  }
  const ventilationOn = G().flags.bunker_vent_off !== true && (G().flags.power ?? 0.35) > 0.04
  for (const rotor of bunkerVentRotors) rotor.rotation.z = ventilationOn ? X.now * 1.4 : 0
  if (!bunkerShowerFlow?.parent || X.scene.getObjectByName('bunker:shower-water-flow') !== bunkerShowerFlow) {
    bunkerShowerFlow = null
    return
  }
  const running = G().flags.home_shower_on === true
  bunkerShowerFlow.visible = running
  if (running) updateHomeShowerFlow(bunkerShowerFlow, X.now * 2.8)
}

/** Build the complete sealed 18 × 18 m starter bunker: airlock, spine corridor and four functional wings. */
export function spawnStartBunker(key: string, O: ChunkObjects) {
  if (X.interactables.some((item) => item.id === 'bunker:bed')) return
  bunkerVentRotors = []
  const shell = new THREE.Group()
  shell.name = 'bunker:architecture'

  const box = (
    name: string,
    color: string | THREE.Material,
    size: [number, number, number],
    at: [number, number, number],
    rotation: [number, number, number] = [0, 0, 0],
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), typeof color === 'string' ? mat(color) : color)
    mesh.name = name
    mesh.geometry.userData.ownedAssemblyGeometry = true
    mesh.position.set(...at)
    mesh.rotation.set(...rotation)
    mesh.castShadow = true
    mesh.receiveShadow = true
    shell.add(mesh)
    return mesh
  }
  const cylinder = (
    name: string,
    radius: number,
    length: number,
    at: [number, number, number],
    color = 'metal',
    rotation: [number, number, number] = [0, 0, 0],
  ) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 12), mat(color))
    mesh.name = name
    mesh.geometry.userData.ownedAssemblyGeometry = true
    mesh.position.set(...at)
    mesh.rotation.set(...rotation)
    mesh.castShadow = true
    mesh.receiveShadow = true
    shell.add(mesh)
    return mesh
  }
  const collider = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    O.cols.push(X.phys.staticBox(x, y, z, sx / 2, sy / 2, sz / 2, 0, { kind: 'static', surface: 'concrete' }))
  }
  const wallZ = (id: string, z: number, x0: number, x1: number, openings: Array<{ at: number; width: number }> = []) => {
    const sorted = [...openings].sort((a, b) => a.at - b.at)
    let cursor = x0
    const addSegment = (from: number, to: number) => {
      if (to - from < 0.05) return
      const width = to - from
      box(`bunker:wall:${id}`, 'concrete2', [width, WALL_TOP, 0.2], [(from + to) / 2, FLOOR + WALL_TOP / 2, z])
      collider((from + to) / 2, FLOOR + WALL_TOP / 2, z, width, WALL_TOP, 0.2)
    }
    for (const opening of sorted) {
      const left = opening.at - opening.width / 2
      const right = opening.at + opening.width / 2
      addSegment(cursor, left)
      // Lintel over a clear 2.25 m doorway, plus restrained steel jambs.
      const lintelH = WALL_TOP - 2.25
      box(`bunker:lintel:${id}`, 'concrete2', [opening.width, lintelH, 0.2], [opening.at, FLOOR + 2.25 + lintelH / 2, z])
      collider(opening.at, FLOOR + 2.25 + lintelH / 2, z, opening.width, lintelH, 0.2)
      for (const side of [-1, 1]) {
        box(`bunker:door-jamb:${id}`, 'metal', [0.055, 2.25, 0.26], [opening.at + side * (opening.width / 2 - 0.03), FLOOR + 1.125, z])
      }
      cursor = right
    }
    addSegment(cursor, x1)
  }
  const wallX = (id: string, x: number, z0: number, z1: number, openings: Array<{ at: number; width: number }> = []) => {
    const sorted = [...openings].sort((a, b) => a.at - b.at)
    let cursor = z0
    const addSegment = (from: number, to: number) => {
      if (to - from < 0.05) return
      const depth = to - from
      box(`bunker:wall:${id}`, 'concrete2', [0.2, WALL_TOP, depth], [x, FLOOR + WALL_TOP / 2, (from + to) / 2])
      collider(x, FLOOR + WALL_TOP / 2, (from + to) / 2, 0.2, WALL_TOP, depth)
    }
    for (const opening of sorted) {
      const near = opening.at - opening.width / 2
      const far = opening.at + opening.width / 2
      addSegment(cursor, near)
      const lintelH = WALL_TOP - 2.25
      box(`bunker:lintel:${id}`, 'concrete2', [0.2, lintelH, opening.width], [x, FLOOR + 2.25 + lintelH / 2, opening.at])
      collider(x, FLOOR + 2.25 + lintelH / 2, opening.at, 0.2, lintelH, opening.width)
      for (const side of [-1, 1]) {
        box(`bunker:door-jamb:${id}`, 'metal', [0.26, 2.25, 0.055], [x, FLOOR + 1.125, opening.at + side * (opening.width / 2 - 0.03)])
      }
      cursor = far
    }
    addSegment(cursor, z1)
  }
  const floorZone = (id: string, color: string, x0: number, z0: number, x1: number, z1: number) => {
    box(`bunker:floor:${id}`, color, [x1 - x0, 0.018, z1 - z0], [(x0 + x1) / 2, FLOOR + 0.009, (z0 + z1) / 2])
  }
  const floorJoints = (id: string, x0: number, z0: number, x1: number, z1: number, spacing = 1.2) => {
    const strips: Array<[number, number, number, number]> = []
    for (let x = x0 + spacing; x < x1; x += spacing) strips.push([x, (z0 + z1) / 2, 0.012, z1 - z0])
    for (let z = z0 + spacing; z < z1; z += spacing) strips.push([(x0 + x1) / 2, z, x1 - x0, 0.012])
    if (!strips.length) return
    const geometry = new THREE.BoxGeometry(1, 1, 1)
    geometry.userData.ownedAssemblyGeometry = true
    const mesh = new THREE.InstancedMesh(geometry, mat('dark'), strips.length)
    mesh.name = `bunker:floor-joints:${id}`
    mesh.castShadow = false
    mesh.receiveShadow = false
    const transform = new THREE.Object3D()
    strips.forEach(([x, z, sx, sz], i) => {
      transform.position.set(x, FLOOR + 0.0205, z)
      transform.scale.set(sx, 0.003, sz)
      transform.updateMatrix()
      mesh.setMatrixAt(i, transform.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    shell.add(mesh)
  }
  const lamp = (id: string, x: number, z: number, power = 3.6, range = 7.2, color = 0xffd39a) => {
    box(`bunker:light-housing:${id}`, 'dark', [0.7, 0.09, 0.28], [x, FLOOR + 3.0, z])
    const light = new THREE.PointLight(color, power, range, 2)
    light.position.set(x, FLOOR + 2.76, z)
    light.name = `bunker:light:${id}`
    light.visible = !G().flags.bunker_lights_off
    shell.add(light)
  }
  const grille = (id: string, x: number, z: number, width = 0.8) => {
    box(`bunker:vent-grille:${id}`, 'dark', [width, 0.035, 0.44], [x, FLOOR + 3.015, z])
    for (let i = 0; i < 5; i++) {
      box(`bunker:vent-slat:${id}`, 'metal', [0.025, 0.022, 0.38], [x - width * 0.38 + i * width * 0.19, FLOOR + 3.04, z])
    }
  }
  const roomPlaque = (id: string, x: number, z: number, accent: string, side: -1 | 1, text: string) => {
    const faceZ = z + side * 0.14
    box(`bunker:sign:${id}:back`, label(text), [1.32, 0.38, 0.055], [x, FLOOR + 2.48, faceZ])
    box(`bunker:sign:${id}:stripe`, accent, [0.12, 0.27, 0.025], [x - 0.52, FLOOR + 2.48, faceZ + side * 0.04])
    for (let i = 0; i < 3; i++) box(`bunker:sign:${id}:mark`, i === 0 ? accent : 'metal', [0.42 - i * 0.07, 0.035, 0.022], [x + 0.18, FLOOR + 2.57 - i * 0.09, faceZ + side * 0.04])
  }

  // Reinforced outer shell and sealed bulkhead hatch; no doorway opens to the streamed surface world.
  box('bunker:floor:reinforced-slab', 'castConcrete', [18, 0.3, 18], [11, FLOOR - 0.15, 9])
  box('bunker:roof:reinforced-slab', 'castConcrete', [18, 0.3, 18], [11, FLOOR + 3.45, 9])
  box('bunker:outer-wall:west', 'castConcrete', [0.3, 3.2, 18], [ROOM_X0, FLOOR + 1.6, 9])
  box('bunker:outer-wall:east', 'castConcrete', [0.3, 3.2, 18], [ROOM_X1, FLOOR + 1.6, 9])
  box('bunker:outer-wall:north', 'castConcrete', [18, 3.2, 0.3], [11, FLOOR + 1.6, ROOM_Z0])
  box('bunker:outer-wall:south', 'castConcrete', [18, 3.2, 0.3], [11, FLOOR + 1.6, ROOM_Z1])
  collider(11, FLOOR - 0.15, 9, 18, 0.3, 18)
  collider(11, FLOOR + 3.45, 9, 18, 0.3, 18)
  collider(ROOM_X0, FLOOR + 1.6, 9, 0.3, 3.2, 18)
  collider(ROOM_X1, FLOOR + 1.6, 9, 0.3, 3.2, 18)
  collider(11, FLOOR + 1.6, ROOM_Z0, 18, 3.2, 0.3)
  collider(11, FLOOR + 1.6, ROOM_Z1, 18, 3.2, 0.3)

  // H-shaped circulation: a short sealed airlock feeds the central spine; four wings have framed doorways.
  wallZ('mess-hall', HALL_Z0, ROOM_X0 + 0.15, ROOM_X1 - 0.15, [{ at: 6.2, width: 1.45 }, { at: 13.1, width: 1.45 }])
  wallZ('quarters-hall', HALL_Z1, ROOM_X0 + 0.15, ROOM_X1 - 0.15, [{ at: 6.2, width: 1.45 }, { at: 13.1, width: 1.45 }])
  wallX('north-wing', 10.5, ROOM_Z0 + 0.15, HALL_Z0 - 0.1, [{ at: 3.65, width: 1.35 }])
  wallX('south-wing', 10.5, HALL_Z1 + 0.1, ROOM_Z1 - 0.15, [{ at: 13.4, width: 1.35 }])
  wallX('stores', 15.4, HALL_Z1 + 0.1, ROOM_Z1 - 0.15, [{ at: 13.4, width: 1.25 }])
  wallX('airlock', 5.0, HALL_Z0 + 0.1, HALL_Z1 - 0.1, [{ at: 8.4, width: 1.35 }])
  roomPlaque('mess', 6.2, HALL_Z0, 'orange', 1, 'КУХНЯ · СТОЛОВАЯ')
  roomPlaque('mechanical', 13.1, HALL_Z0, 'green', 1, 'ВЕНТИЛЯЦИЯ · ФИЛЬТРЫ')
  roomPlaque('washroom', 6.2, HALL_Z1, 'green', -1, 'ДУШ · ПРАЧЕЧНАЯ')
  roomPlaque('sleeping', 13.1, HALL_Z1, 'orange', -1, 'ЖИЛОЙ ОТСЕК')
  box('bunker:hall-kickplate:north', 'dark', [14.4, 0.16, 0.08], [12.6, FLOOR + 0.08, 7.42])
  box('bunker:hall-kickplate:south', 'dark', [14.4, 0.16, 0.08], [12.6, FLOOR + 0.08, 9.38])
  for (let i = 0; i < 12; i++) box('bunker:hall-floor-marker', i % 3 ? 'dark' : 'orange', [0.42, 0.018, 0.05], [5.65 + i * 0.88, FLOOR + 0.02, 8.42])

  // Zone-specific floor finishes visibly establish that these are rooms, not one box.
  floorZone('mess', 'concrete2', 2.2, 0.2, 10.38, 7.18)
  floorZone('plant', 'metal', 10.62, 0.2, 19.78, 7.18)
  floorZone('washroom', 'bathTile', 2.2, 9.62, 10.38, 17.78)
  floorZone('sleeping', 'dark', 10.62, 9.62, 15.28, 17.78)
  floorZone('stores', 'concrete2', 15.52, 9.62, 19.78, 17.78)
  floorZone('spine', 'concrete2', 5.12, 7.42, 19.78, 9.38)
  floorZone('airlock', 'hazard', 2.2, 7.42, 4.88, 9.38)
  floorJoints('mess', 2.2, 0.2, 10.38, 7.18)
  floorJoints('plant', 10.62, 0.2, 19.78, 7.18)
  floorJoints('washroom', 2.2, 9.62, 10.38, 17.78, 0.6)
  floorJoints('sleeping', 10.62, 9.62, 15.28, 17.78)
  floorJoints('stores', 15.52, 9.62, 19.78, 17.78)
  floorJoints('spine', 5.12, 7.42, 19.78, 9.38, 1.6)
  floorJoints('airlock', 2.2, 7.42, 4.88, 9.38, 0.7)

  // Sealed inner airlock hatch, pressure wheel, hazard striping and inspection lamp.
  box('bunker:airlock-hatch', 'metal', [0.16, 2.45, 1.38], [2.28, FLOOR + 1.25, 8.4])
  box('bunker:airlock-hatch-reinforcement', 'dark', [0.045, 2.05, 1.02], [2.17, FLOOR + 1.25, 8.4])
  cylinder('bunker:airlock-wheel', 0.23, 0.07, [2.08, FLOOR + 1.32, 8.4], 'orange', [0, 0, Math.PI / 2])
  cylinder('bunker:airlock-wheel-hub', 0.08, 0.1, [2.02, FLOOR + 1.32, 8.4], 'metal', [0, 0, Math.PI / 2])
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2
    box('bunker:airlock-wheel-spoke', 'metal', [0.035, 0.34, 0.035], [2.0, FLOOR + 1.32 + Math.sin(angle) * 0.16, 8.4 + Math.cos(angle) * 0.16], [angle, 0, Math.PI / 2])
  }
  for (let i = 0; i < 7; i++) box('bunker:airlock-hazard-mark', i % 2 ? 'dark' : 'orange', [0.08, 0.04, 0.18], [2.06, FLOOR + 0.16, 7.88 + i * 0.17])
  lamp('airlock', 3.6, 8.4, 1.8, 4.2, 0xffbd66)

  // Commons / galley: reclaimed apartment kitchen assembly, table, benches, ration shelf and wash station.
  box('bunker:mess-table', 'wood', [2.0, 0.12, 0.95], [7.5, FLOOR + 0.82, 5.35])
  for (const x of [6.7, 8.3]) box('bunker:mess-table-leg', 'dark', [0.09, 0.78, 0.09], [x, FLOOR + 0.4, 5.35])
  for (const z of [4.65, 6.05]) {
    box('bunker:bench-seat', 'wood', [1.8, 0.14, 0.34], [7.5, FLOOR + 0.48, z])
    for (const x of [6.75, 8.25]) box('bunker:bench-leg', 'metal', [0.07, 0.46, 0.07], [x, FLOOR + 0.23, z])
  }
  box('bunker:ration-rack-frame', 'metal', [0.12, 1.85, 2.0], [2.75, FLOOR + 0.93, 4.7])
  for (const y of [0.5, 1.0, 1.5]) box('bunker:ration-rack-shelf', 'wood', [0.38, 0.06, 1.85], [2.98, FLOOR + y, 4.7])
  const kitchen = buildKitchenUnit()
  kitchen.position.set(5.2, FLOOR, 2.6)
  kitchen.name = 'bunker:kitchen'
  X.scene.add(kitchen)
  O.meshes.push(kitchen)
  lamp('mess', 6.0, 3.2, 3.8, 7.5)
  lamp('commons', 8.5, 5.8, 2.8, 6.5)

  // Sanitation / laundry room: existing bathroom set and its working shower-water animation.
  const bathroom = buildBathroomFixtures()
  bathroom.position.set(4.0, FLOOR, 13.0)
  bathroom.name = 'bunker:washroom'
  bunkerShowerFlow = createHomeShowerFlow()
  bunkerShowerFlow.name = 'bunker:shower-water-flow'
  bathroom.add(bunkerShowerFlow)
  X.scene.add(bathroom)
  O.meshes.push(bathroom)
  box('bunker:laundry-machine', 'metal', [0.9, 1.1, 0.8], [8.5, FLOOR + 0.55, 15.8])
  cylinder('bunker:laundry-door-rim', 0.29, 0.045, [8.5, FLOOR + 0.55, 15.37], 'dark', [Math.PI / 2, 0, 0])
  cylinder('bunker:laundry-door-glass', 0.21, 0.05, [8.5, FLOOR + 0.55, 15.33], 'green', [Math.PI / 2, 0, 0])
  box('bunker:laundry-control', 'orange', [0.18, 0.12, 0.05], [8.5, FLOOR + 0.91, 15.35])
  box('bunker:utility-sink', 'metal', [1.0, 0.78, 0.55], [7.9, FLOOR + 0.39, 11.0])
  box('bunker:utility-sink-basin', 'dark', [0.72, 0.035, 0.38], [7.9, FLOOR + 0.81, 10.7])
  lamp('washroom', 7.2, 14.6, 3.1, 6.8, 0xd5eaff)

  // Mechanical room / air plant: purifier, holding tanks, generator, service trunk and branched ducts.
  cylinder('bunker:water-tank:main', 0.7, 1.85, [12.1, FLOOR + 0.94, 2.35], 'metal')
  cylinder('bunker:water-tank:cap', 0.73, 0.11, [12.1, FLOOR + 1.9, 2.35], 'orange')
  box('bunker:water-tank-label', label('ЗАПАС ВОДЫ'), [0.86, 0.16, 0.025], [12.1, FLOOR + 0.95, 3.04])
  for (const y of [0.35, 0.75, 1.15, 1.55]) box('bunker:water-tank-rib', 'dark', [1.34, 0.055, 1.34], [12.1, FLOOR + y, 2.35])
  box('bunker:filter-skid', 'dark', [1.15, 0.25, 0.8], [14.0, FLOOR + 0.14, 2.25])
  for (let i = 0; i < 3; i++) {
    cylinder('bunker:filter-canister', 0.2, 1.05, [13.65 + i * 0.34, FLOOR + 0.72, 2.25], i === 1 ? 'green' : 'metal')
    cylinder('bunker:filter-cap', 0.22, 0.08, [13.65 + i * 0.34, FLOOR + 1.28, 2.25], 'orange')
  }
  box('bunker:filter-label', label('УГОЛЬНЫЙ ФИЛЬТР'), [1.08, 0.15, 0.025], [14.0, FLOOR + 1.48, 2.7])
  box('bunker:generator', 'dark', [1.65, 1.25, 1.1], [17.2, FLOOR + 0.63, 2.4])
  box('bunker:generator-panel', 'green', [0.62, 0.32, 0.04], [17.2, FLOOR + 0.85, 1.82])
  box('bunker:generator-label', label('ДИЗЕЛЬ · РЕЗЕРВ'), [1.18, 0.15, 0.025], [17.2, FLOOR + 1.14, 3.0])
  for (const x of [16.65, 17.75]) cylinder('bunker:generator-exhaust', 0.08, 0.24, [x, FLOOR + 1.34, 2.4], 'metal')
  box('bunker:service-cabinet', 'metal', [1.1, 1.75, 0.65], [18.65, FLOOR + 0.88, 5.5])
  box('bunker:service-cabinet-display', 'green', [0.42, 0.24, 0.035], [18.65, FLOOR + 1.28, 5.14])
  box('bunker:service-cabinet-label', label('ВОЗДУХ · ДАВЛЕНИЕ'), [0.96, 0.13, 0.025], [18.65, FLOOR + 1.57, 5.12])
  for (const z of [5.0, 5.4, 5.8]) cylinder('bunker:service-control', 0.06, 0.06, [18.65, FLOOR + 0.84, z], 'orange', [Math.PI / 2, 0, 0])
  // Duct trunk runs above the passage, then branches into each room through independent grilles.
  box('bunker:vent-main-duct', 'metal', [13.2, 0.42, 0.42], [11.3, FLOOR + 2.72, 7.78])
  box('bunker:vent-branch-north', 'metal', [0.42, 0.38, 5.8], [14.3, FLOOR + 2.72, 4.9])
  box('bunker:vent-branch-south', 'metal', [0.42, 0.38, 7.4], [14.1, FLOOR + 2.72, 11.5])
  box('bunker:vent-branch-west', 'metal', [0.42, 0.38, 5.0], [6.0, FLOOR + 2.72, 4.0])
  box('bunker:vent-fan-casing', 'dark', [1.3, 0.92, 0.48], [18.2, FLOOR + 2.02, 1.25])
  cylinder('bunker:vent-fan-ring', 0.4, 0.1, [18.2, FLOOR + 2.02, 0.98], 'metal', [Math.PI / 2, 0, 0])
  cylinder('bunker:vent-fan-hub', 0.12, 0.14, [18.2, FLOOR + 2.02, 0.9], 'orange', [Math.PI / 2, 0, 0])
  const fanRotor = new THREE.Group()
  fanRotor.name = 'bunker:vent-fan-rotor'
  fanRotor.position.set(18.2, FLOOR + 2.02, 0.88)
  shell.add(fanRotor)
  bunkerVentRotors.push(fanRotor)
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.035), mat('metal'))
    blade.name = 'bunker:vent-fan-blade'
    blade.geometry.userData.ownedAssemblyGeometry = true
    blade.position.set(Math.cos(angle) * 0.16, Math.sin(angle) * 0.16, 0)
    blade.rotation.z = angle + Math.PI / 4
    fanRotor.add(blade)
  }
  box('bunker:vent-intake-stack', 'metal', [0.38, 0.78, 0.38], [18.2, FLOOR + 2.88, 1.0])
  box('bunker:vent-intake-cap', 'orange', [0.62, 0.08, 0.62], [18.2, FLOOR + 3.23, 1.0])
  for (const [id, x, z] of [
    ['mess', 6.0, 4.0], ['plant', 15.0, 3.6], ['washroom', 6.2, 14.4], ['sleeping', 12.8, 15.8], ['stores', 17.3, 15.8], ['hall', 10.8, 8.5],
  ] as const) grille(id, x, z, id === 'hall' ? 1.2 : 0.9)
  // Exposed color-coded utility lines and shutoff valves along the plant-room walls.
  box('bunker:pipe-water-cold', 'green', [0.07, 0.07, 5.6], [11.1, FLOOR + 1.65, 4.7])
  box('bunker:pipe-water-hot', 'orange', [0.07, 0.07, 4.2], [11.5, FLOOR + 1.5, 4.0])
  for (const z of [3.6, 4.7, 5.8]) cylinder('bunker:pipe-valve', 0.13, 0.07, [11.1, FLOOR + 1.65, z], 'metal', [0, 0, Math.PI / 2])
  lamp('plant', 15.1, 4.5, 2.6, 6.0, 0xffc980)

  // Sleeping room and stores: personal bunk, spare fold-out cot, steel lockers and sealed supply crates.
  const bed = buildBedDetails()
  bed.position.set(BUNKER_BED.x, FLOOR, BUNKER_BED.z)
  bed.name = 'bunker:bed-furnishing'
  X.scene.add(bed)
  O.meshes.push(bed)
  box('bunker:spare-cot-frame', 'metal', [0.9, 0.16, 1.9], [14.0, FLOOR + 0.34, 15.5])
  box('bunker:spare-cot-mattress', 'cloth', [0.86, 0.18, 1.84], [14.0, FLOOR + 0.51, 15.5])
  for (const x of [13.58, 14.42]) for (const z of [14.65, 16.35]) box('bunker:spare-cot-leg', 'dark', [0.06, 0.34, 0.06], [x, FLOOR + 0.17, z])
  box('bunker:locker-bank', 'metal', [0.58, 1.9, 2.25], [14.7, FLOOR + 0.95, 11.5])
  for (const z of [10.75, 11.5, 12.25]) box('bunker:locker-door', 'dark', [0.035, 1.65, 0.68], [14.39, FLOOR + 0.95, z])
  for (const z of [10.95, 11.7, 12.45]) box('bunker:locker-handle', 'orange', [0.05, 0.18, 0.035], [14.35, FLOOR + 0.95, z])
  for (const [x, z] of [[16.5, 10.8], [18.6, 11.7], [16.5, 14.8], [18.5, 15.2]] as const) {
    box('bunker:supply-crate', 'wood', [0.82, 0.66, 0.72], [x, FLOOR + 0.33, z])
    box('bunker:supply-crate-band', 'orange', [0.84, 0.06, 0.09], [x, FLOOR + 0.34, z - 0.37])
  }
  lamp('sleeping', 12.8, 13.7, 2.4, 5.8, 0xffdcae)
  lamp('stores', 17.6, 16.1, 1.8, 4.8, 0xffc980)

  // Hall-mounted controls sit at the mouths of their branches, with visible labels/indicators.
  box('bunker:radio-console', 'dark', [0.82, 0.46, 0.14], [8.1, FLOOR + 1.23, 7.55])
  box('bunker:radio-display', 'green', [0.42, 0.18, 0.025], [8.1, FLOOR + 1.29, 7.47])
  box('bunker:radio-speaker', 'metal', [0.16, 0.18, 0.025], [7.78, FLOOR + 1.28, 7.47])
  box('bunker:radio-antenna', 'metal', [0.04, 0.56, 0.04], [8.45, FLOOR + 1.62, 7.55])
  box('bunker:breaker-panel', 'metal', [0.82, 1.12, 0.14], [16.8, FLOOR + 1.1, 7.55])
  box('bunker:breaker-panel-face', 'dark', [0.58, 0.76, 0.045], [16.8, FLOOR + 1.1, 7.46])
  box('bunker:breaker-indicator', 'orange', [0.18, 0.12, 0.025], [16.8, FLOOR + 1.38, 7.44])
  box('bunker:breaker-switch', 'green', [0.12, 0.24, 0.035], [16.8, FLOOR + 0.93, 7.44])
  for (let i = 0; i < 9; i++) box('bunker:hall-hazard-stripe', i % 2 ? 'dark' : 'orange', [0.32, 0.035, 0.06], [5.5 + i * 0.42, FLOOR + 0.018, 8.4])
  lamp('spine', 10.8, 8.4, 3.2, 10.0)

  // Publish architecture in the chunk lifecycle; everything remains sealed and is disposed on deactivation.
  X.scene.add(shell)
  O.meshes.push(shell)

  const bedFocus = new THREE.Vector3(BUNKER_BED.x, FLOOR + 0.8, BUNKER_BED.z)
  addInteract(key, {
    id: 'bunker:bed', kind: 'device', radius: 1.45, pos: () => bedFocus,
    prompt: () => 'Отдохнуть на койке (сон и сохранение)',
    act: () => {
      if (X.actors.some((actor) => !actor.dead && actor.kind === 'enemy' && actor.pos.distanceTo(X.player.pos) < 35)) {
        G().note('Отдых невозможен: рядом опасность', 'bad')
        audio.sfx('bad')
        return
      }
      audio.sfx('use')
      useGame.setState({ homeUi: 'sleep' })
    },
  })

  const stashFocus = new THREE.Vector3(BUNKER_STASH.x, FLOOR + 0.5, BUNKER_STASH.z)
  const locker = buildPersonalStashBox()
  locker.position.set(BUNKER_STASH.x, FLOOR + 0.012, BUNKER_STASH.z)
  locker.name = 'bunker:personal-stash'
  X.scene.add(locker)
  O.meshes.push(locker)
  O.cols.push(X.phys.staticBox(BUNKER_STASH.x, FLOOR + 0.38, BUNKER_STASH.z, 0.45, 0.38, 0.29, 0, { kind: 'static', surface: 'metal' }))
  addInteract(key, {
    id: 'bunker:stash', kind: 'container', radius: 1.25, pos: () => stashFocus,
    prompt: () => {
      const count = Object.values(G().stash).reduce((sum, amount) => sum + amount, 0)
      return count ? `Личный запас бункера (${count})` : 'Личный запас бункера (пусто)'
    },
    act: () => {
      audio.sfx('door')
      useGame.setState({ homeUi: 'stash' })
    },
  })

  const switchPos = new THREE.Vector3(16.8, FLOOR + 1.1, 7.85)
  addInteract(key, {
    id: 'bunker:power', kind: 'device', radius: 1.1, pos: () => switchPos,
    prompt: () => G().flags.bunker_lights_off ? 'Включить свет в бункере' : 'Выключить свет в бункере',
    act: () => {
      const off = !G().flags.bunker_lights_off
      useGame.setState({ flags: { ...G().flags, bunker_lights_off: off } })
      shell.traverse((item) => { if (item instanceof THREE.PointLight) item.visible = !off })
      audio.sfx('click')
      G().note(off ? 'Аварийный режим освещения' : 'Освещение бункера включено', 'info')
    },
  })

  const ventPos = new THREE.Vector3(18.65, FLOOR + 1.25, 6.15)
  addInteract(key, {
    id: 'bunker:ventilation', kind: 'device', radius: 1.15, pos: () => ventPos,
    prompt: () => G().flags.bunker_vent_off ? 'Включить вентиляцию' : 'Остановить вентиляцию',
    act: () => {
      const off = !G().flags.bunker_vent_off
      useGame.setState({ flags: { ...G().flags, bunker_vent_off: off } })
      audio.sfx('click')
      G().note(off ? 'Вентилятор остановлен; воздух циркулировать не будет' : 'Циркуляция воздуха восстановлена', off ? 'bad' : 'good')
    },
  })

  const showerPos = new THREE.Vector3(5.06, FLOOR + 1.064, 12.2)
  addInteract(key, {
    id: 'bunker:shower', kind: 'device', radius: 1.15, pos: () => showerPos,
    prompt: () => G().flags.home_shower_on ? 'Выключить душ' : 'Включить душ',
    act: () => {
      const on = !G().flags.home_shower_on
      useGame.setState({ flags: { ...G().flags, home_shower_on: on } })
      audio.sfx('click')
      G().note(on ? 'Душ включён; запас воды ограничен' : 'Душ выключен', 'info')
    },
  })

  const radioPos = new THREE.Vector3(8.1, FLOOR + 1.23, 7.9)
  addInteract(key, {
    id: 'bunker:radio', kind: 'device', radius: 1.2, pos: () => radioPos,
    prompt: () => G().flags['bunker:radio'] ? 'Настроить аварийный приёмник' : 'Включить аварийный приёмник',
    act: () => {
      const mode = (Number(G().flags['bunker:radio'] ?? 0) + 1) % 4
      useGame.setState({ flags: { ...G().flags, 'bunker:radio': mode } })
      audio.sfx('click')
      G().note(['Приёмник выключен', 'Настроен сигнал убежища', 'Метеосводка', 'Неизвестная несущая'][mode], 'info')
    },
  })
}
