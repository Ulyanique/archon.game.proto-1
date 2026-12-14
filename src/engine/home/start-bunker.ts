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
const ROOM_X1 = 26
const ROOM_Z0 = 0
const ROOM_Z1 = 20
const HALL_Z0 = 8.0
const HALL_Z1 = 10.2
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

/** Build the complete sealed 24 × 20 m starter bunker: airlock, spine corridor and four functional wings. */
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
  box('bunker:floor:reinforced-slab', 'castConcrete', [24, 0.3, 20], [14, FLOOR - 0.15, 10])
  box('bunker:roof:reinforced-slab', 'castConcrete', [24, 0.3, 20], [14, FLOOR + 3.45, 10])
  box('bunker:outer-wall:west', 'castConcrete', [0.3, 3.2, 20], [ROOM_X0, FLOOR + 1.6, 10])
  box('bunker:outer-wall:east', 'castConcrete', [0.3, 3.2, 20], [ROOM_X1, FLOOR + 1.6, 10])
  box('bunker:outer-wall:north', 'castConcrete', [24, 3.2, 0.3], [14, FLOOR + 1.6, ROOM_Z0])
  box('bunker:outer-wall:south', 'castConcrete', [24, 3.2, 0.3], [14, FLOOR + 1.6, ROOM_Z1])
  collider(14, FLOOR - 0.15, 10, 24, 0.3, 20)
  collider(14, FLOOR + 3.45, 10, 24, 0.3, 20)
  collider(ROOM_X0, FLOOR + 1.6, 10, 0.3, 3.2, 20)
  collider(ROOM_X1, FLOOR + 1.6, 10, 0.3, 3.2, 20)
  collider(14, FLOOR + 1.6, ROOM_Z0, 24, 3.2, 0.3)
  collider(14, FLOOR + 1.6, ROOM_Z1, 24, 3.2, 0.3)

  // H-shaped circulation: a short sealed airlock feeds the central spine; four wings have framed doorways.
  wallZ('commons-hall', HALL_Z0, ROOM_X0 + 0.15, ROOM_X1 - 0.15, [
    { at: 6.2, width: 1.45 }, { at: 13.8, width: 1.45 }, { at: 21.5, width: 1.45 },
  ])
  wallZ('cabins-hall', HALL_Z1, ROOM_X0 + 0.15, ROOM_X1 - 0.15, [
    { at: 5, width: 1.4 }, { at: 11, width: 1.4 }, { at: 17, width: 1.4 }, { at: 23, width: 1.4 },
  ])
  wallX('mess-showers', 10.5, ROOM_Z0 + 0.15, HALL_Z0 - 0.1)
  wallX('showers-plant', 17.5, ROOM_Z0 + 0.15, HALL_Z0 - 0.1)
  wallX('cabin-divider-a', 8, HALL_Z1 + 0.1, ROOM_Z1 - 0.15)
  wallX('cabin-divider-b', 14, HALL_Z1 + 0.1, ROOM_Z1 - 0.15)
  wallX('cabin-divider-c', 20, HALL_Z1 + 0.1, ROOM_Z1 - 0.15)
  wallX('airlock', 4.2, HALL_Z0 + 0.1, HALL_Z1 - 0.1, [{ at: 9.1, width: 1.35 }])
  roomPlaque('mess', 6.2, HALL_Z0, 'orange', 1, 'КУХНЯ · СТОЛОВАЯ')
  roomPlaque('showers', 13.8, HALL_Z0, 'green', 1, 'ОБЩАЯ ДУШЕВАЯ')
  roomPlaque('mechanical', 21.5, HALL_Z0, 'green', 1, 'ВЕНТИЛЯЦИЯ · ФИЛЬТРЫ')
  for (const [i, x] of [5, 11, 17, 23].entries()) roomPlaque(`cabin-${i + 1}`, x, HALL_Z1, 'orange', -1, 'ЖИЛАЯ КАЮТА · ТИП А')
  box('bunker:hall-kickplate:north', 'dark', [20.4, 0.16, 0.08], [15.6, FLOOR + 0.08, 8.12])
  box('bunker:hall-kickplate:south', 'dark', [20.4, 0.16, 0.08], [15.6, FLOOR + 0.08, 10.08])
  for (let i = 0; i < 20; i++) box('bunker:hall-floor-marker', i % 3 ? 'dark' : 'orange', [0.42, 0.018, 0.05], [5.45 + i * 1.0, FLOOR + 0.02, 9.12])

  // Zone-specific floor finishes visibly establish that these are rooms, not one box.
  floorZone('mess', 'concrete2', 2.2, 0.2, 10.38, 7.88)
  floorZone('showers', 'bathTile', 10.62, 0.2, 17.38, 7.88)
  floorZone('plant', 'metal', 17.62, 0.2, 25.78, 7.88)
  floorZone('spine', 'concrete2', 5.12, 8.12, 25.78, 10.08)
  floorZone('airlock', 'hazard', 2.2, 8.12, 4.88, 10.08)
  floorJoints('mess', 2.2, 0.2, 10.38, 7.88)
  floorJoints('showers', 10.62, 0.2, 17.38, 7.88, 0.6)
  floorJoints('plant', 17.62, 0.2, 25.78, 7.88)
  floorJoints('spine', 5.12, 8.12, 25.78, 10.08, 1.6)
  floorJoints('airlock', 2.2, 8.12, 4.88, 10.08, 0.7)
  const cabinRanges = [
    { id: '01', x0: 2.2, x1: 7.88 },
    { id: '02', x0: 8.12, x1: 13.88 },
    { id: '03', x0: 14.12, x1: 19.88 },
    { id: '04', x0: 20.12, x1: 25.78 },
  ]
  for (const cabin of cabinRanges) {
    floorZone(`cabin-${cabin.id}`, 'dark', cabin.x0, 10.32, cabin.x1, 19.78)
    floorJoints(`cabin-${cabin.id}`, cabin.x0, 10.32, cabin.x1, 19.78)
  }

  // Sealed inner airlock hatch, pressure wheel, hazard striping and inspection lamp.
  box('bunker:airlock-hatch', 'metal', [0.16, 2.45, 1.38], [2.28, FLOOR + 1.25, 9.1])
  box('bunker:airlock-hatch-reinforcement', 'dark', [0.045, 2.05, 1.02], [2.17, FLOOR + 1.25, 9.1])
  cylinder('bunker:airlock-wheel', 0.23, 0.07, [2.08, FLOOR + 1.32, 9.1], 'orange', [0, 0, Math.PI / 2])
  cylinder('bunker:airlock-wheel-hub', 0.08, 0.1, [2.02, FLOOR + 1.32, 9.1], 'metal', [0, 0, Math.PI / 2])
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2
    box('bunker:airlock-wheel-spoke', 'metal', [0.035, 0.34, 0.035], [2.0, FLOOR + 1.32 + Math.sin(angle) * 0.16, 9.1 + Math.cos(angle) * 0.16], [angle, 0, Math.PI / 2])
  }
  for (let i = 0; i < 7; i++) box('bunker:airlock-hazard-mark', i % 2 ? 'dark' : 'orange', [0.08, 0.04, 0.18], [2.06, FLOOR + 0.16, 8.58 + i * 0.17])
  lamp('airlock', 3.6, 9.1, 1.8, 4.2, 0xffbd66)

  // Shared mess hall: one large galley and communal seating for the whole crew.
  box('bunker:mess-table', 'wood', [4.6, 0.12, 1.05], [6.35, FLOOR + 0.82, 5.55])
  for (const x of [4.25, 6.35, 8.45]) box('bunker:mess-table-leg', 'dark', [0.09, 0.78, 0.09], [x, FLOOR + 0.4, 5.55])
  for (const z of [4.62, 6.48]) {
    box('bunker:bench-seat', 'wood', [4.2, 0.14, 0.34], [6.35, FLOOR + 0.48, z])
    for (const x of [4.45, 8.25]) box('bunker:bench-leg', 'metal', [0.07, 0.46, 0.07], [x, FLOOR + 0.23, z])
  }
  box('bunker:ration-rack-frame', 'metal', [0.12, 1.85, 2.0], [2.75, FLOOR + 0.93, 5.0])
  for (const y of [0.5, 1.0, 1.5]) box('bunker:ration-rack-shelf', 'wood', [0.38, 0.06, 1.85], [2.98, FLOOR + y, 5.0])
  const kitchen = buildKitchenUnit()
  kitchen.position.set(5.2, FLOOR, 2.6)
  kitchen.name = 'bunker:shared-kitchen'
  X.scene.add(kitchen)
  O.meshes.push(kitchen)
  lamp('mess', 5.6, 3.1, 3.8, 7.5)
  lamp('commons', 8.4, 6.2, 2.8, 6.5)

  // Shared washroom: two screened shower stalls plus the common sink, WC and laundry fixture.
  for (let i = 0; i < 2; i++) {
    const x = 11.15 + i * 1.55
    box(`bunker:shower-stall-${i + 1}:pan`, 'metal', [1.32, 0.08, 1.8], [x, FLOOR + 0.04, 2.0])
    box(`bunker:shower-stall-${i + 1}:back`, 'bathTile', [1.32, 2.15, 0.1], [x, FLOOR + 1.075, 1.1])
    for (const side of [-1, 1]) box(`bunker:shower-stall-${i + 1}:divider`, 'bathTile', [0.09, 1.9, 1.8], [x + side * 0.66, FLOOR + 0.95, 2.0])
    box(`bunker:shower-stall-${i + 1}:curtain`, 'glass', [1.2, 1.92, 0.035], [x, FLOOR + 0.96, 2.88])
    cylinder(`bunker:shower-stall-${i + 1}:riser`, 0.035, 1.65, [x, FLOOR + 2.02, 0.72], 'metal')
    cylinder(`bunker:shower-stall-${i + 1}:head`, 0.12, 0.07, [x, FLOOR + 2.78, 0.78], 'metal')
    box(`bunker:shower-stall-${i + 1}:drain`, 'dark', [0.18, 0.02, 0.18], [x, FLOOR + 0.09, 2.0])
    box(`bunker:shower-stall-${i + 1}:mixer`, 'orange', [0.14, 0.2, 0.06], [x + 0.42, FLOOR + 1.08, 2.62])
  }
  const bathroom = buildBathroomFixtures()
  bathroom.position.set(15.65, FLOOR, 4.55)
  bathroom.name = 'bunker:shared-washroom-fixtures'
  bunkerShowerFlow = createHomeShowerFlow()
  bunkerShowerFlow.name = 'bunker:shower-water-flow'
  bathroom.add(bunkerShowerFlow)
  X.scene.add(bathroom)
  O.meshes.push(bathroom)
  box('bunker:laundry-machine', 'metal', [0.9, 1.1, 0.8], [16.1, FLOOR + 0.55, 1.55])
  cylinder('bunker:laundry-door-rim', 0.29, 0.045, [16.1, FLOOR + 0.55, 1.12], 'dark', [Math.PI / 2, 0, 0])
  cylinder('bunker:laundry-door-glass', 0.21, 0.05, [16.1, FLOOR + 0.55, 1.08], 'green', [Math.PI / 2, 0, 0])
  box('bunker:laundry-label', label('ОБЩАЯ ПРАЧЕЧНАЯ'), [0.92, 0.14, 0.025], [16.1, FLOOR + 1.15, 1.12])
  box('bunker:laundry-control', 'orange', [0.18, 0.12, 0.05], [16.1, FLOOR + 0.91, 1.1])
  box('bunker:shower-bench', 'wood', [1.6, 0.12, 0.42], [15.8, FLOOR + 0.48, 7.0])
  for (const x of [15.2, 16.4]) box('bunker:shower-bench-leg', 'metal', [0.06, 0.46, 0.06], [x, FLOOR + 0.23, 7.0])
  lamp('communal-showers', 14.0, 5.9, 3.4, 7.0, 0xd5eaff)

  // Utility plant: one dedicated room for water storage, filtration, backup power and air handling.
  cylinder('bunker:water-tank:main', 0.7, 1.85, [19.0, FLOOR + 0.94, 2.35], 'metal')
  cylinder('bunker:water-tank:cap', 0.73, 0.11, [19.0, FLOOR + 1.9, 2.35], 'orange')
  box('bunker:water-tank-label', label('ЗАПАС ВОДЫ'), [0.86, 0.16, 0.025], [19.0, FLOOR + 0.95, 3.04])
  for (const y of [0.35, 0.75, 1.15, 1.55]) box('bunker:water-tank-rib', 'dark', [1.34, 0.055, 1.34], [19.0, FLOOR + y, 2.35])
  box('bunker:filter-skid', 'dark', [1.15, 0.25, 0.8], [21.2, FLOOR + 0.14, 2.25])
  for (let i = 0; i < 3; i++) {
    cylinder('bunker:filter-canister', 0.2, 1.05, [20.85 + i * 0.34, FLOOR + 0.72, 2.25], i === 1 ? 'green' : 'metal')
    cylinder('bunker:filter-cap', 0.22, 0.08, [20.85 + i * 0.34, FLOOR + 1.28, 2.25], 'orange')
  }
  box('bunker:filter-label', label('УГОЛЬНЫЙ ФИЛЬТР'), [1.08, 0.15, 0.025], [21.2, FLOOR + 1.48, 2.7])
  box('bunker:generator', 'dark', [1.65, 1.25, 1.1], [23.8, FLOOR + 0.63, 2.4])
  box('bunker:generator-panel', 'green', [0.62, 0.32, 0.04], [23.8, FLOOR + 0.85, 1.82])
  box('bunker:generator-label', label('ДИЗЕЛЬ · РЕЗЕРВ'), [1.18, 0.15, 0.025], [23.8, FLOOR + 1.14, 3.0])
  for (const x of [23.25, 24.35]) cylinder('bunker:generator-exhaust', 0.08, 0.24, [x, FLOOR + 1.34, 2.4], 'metal')
  box('bunker:service-cabinet', 'metal', [1.1, 1.75, 0.65], [25.0, FLOOR + 0.88, 5.5])
  box('bunker:service-cabinet-display', 'green', [0.42, 0.24, 0.035], [25.0, FLOOR + 1.28, 5.14])
  box('bunker:service-cabinet-label', label('ВОЗДУХ · ДАВЛЕНИЕ'), [0.96, 0.13, 0.025], [25.0, FLOOR + 1.57, 5.12])
  for (const z of [5.0, 5.4, 5.8]) cylinder('bunker:service-control', 0.06, 0.06, [25.0, FLOOR + 0.84, z], 'orange', [Math.PI / 2, 0, 0])

  // Supply trunks run above the spine; repeatable branches serve common spaces and all private cabins.
  box('bunker:vent-main-duct', 'metal', [20.8, 0.42, 0.42], [15.4, FLOOR + 2.72, 8.55])
  for (const [id, x] of [['kitchen', 6.2], ['showers', 13.8], ['plant', 21.5]] as const)
    box(`bunker:vent-branch-${id}`, 'metal', [0.38, 0.34, 7.0], [x, FLOOR + 2.72, 4.95])
  box('bunker:vent-branch-cabins', 'metal', [0.38, 0.34, 10.8], [14.0, FLOOR + 2.72, 14.0])
  for (const x of [5, 11, 17, 23])
    box('bunker:vent-cabin-feed', 'metal', [Math.abs(x - 14) + 0.5, 0.3, 0.3], [(x + 14) / 2, FLOOR + 2.72, 11.0])
  box('bunker:vent-fan-casing', 'dark', [1.3, 0.92, 0.48], [24.2, FLOOR + 2.02, 1.25])
  cylinder('bunker:vent-fan-ring', 0.4, 0.1, [24.2, FLOOR + 2.02, 0.98], 'metal', [Math.PI / 2, 0, 0])
  cylinder('bunker:vent-fan-hub', 0.12, 0.14, [24.2, FLOOR + 2.02, 0.9], 'orange', [Math.PI / 2, 0, 0])
  const fanRotor = new THREE.Group()
  fanRotor.name = 'bunker:vent-fan-rotor'
  fanRotor.position.set(24.2, FLOOR + 2.02, 0.88)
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
  box('bunker:vent-intake-stack', 'metal', [0.38, 0.78, 0.38], [24.2, FLOOR + 2.88, 1.0])
  box('bunker:vent-intake-cap', 'orange', [0.62, 0.08, 0.62], [24.2, FLOOR + 3.23, 1.0])
  for (const [id, x, z] of [
    ['mess', 6.2, 4.0], ['showers', 13.8, 4.2], ['plant', 21.5, 3.6], ['cabin-01', 5, 15], ['cabin-02', 11, 15], ['cabin-03', 17, 15], ['cabin-04', 23, 15], ['hall', 15, 9.0],
  ] as const) grille(id, x, z, id === 'hall' ? 1.2 : 0.9)
  box('bunker:pipe-water-cold', 'green', [0.07, 0.07, 5.6], [18.1, FLOOR + 1.65, 4.7])
  box('bunker:pipe-water-hot', 'orange', [0.07, 0.07, 4.2], [18.5, FLOOR + 1.5, 4.0])
  for (const z of [3.6, 4.7, 5.8]) cylinder('bunker:pipe-valve', 0.13, 0.07, [18.1, FLOOR + 1.65, z], 'metal', [0, 0, Math.PI / 2])
  lamp('plant', 21.2, 5.0, 2.6, 6.0, 0xffc980)

  // Four private cabins share one repeated bed, wardrobe, desk and personal-storage layout.
  for (const cabin of cabinRanges) {
    const bedX = cabin.x0 + 1.38
    const bedZ = BUNKER_BED.z
    const bed = buildBedDetails()
    bed.position.set(bedX, FLOOR, bedZ)
    bed.rotation.y = -Math.PI / 2
    bed.name = `bunker:cabin-${cabin.id}:bed`
    X.scene.add(bed)
    O.meshes.push(bed)
    O.cols.push(X.phys.staticBox(bedX, FLOOR + 0.34, bedZ, 0.45, 0.34, 1.0, -Math.PI / 2, { kind: 'static', surface: 'wood' }))

    const wardrobeX = cabin.x0 + 1.0
    box(`bunker:cabin-${cabin.id}:wardrobe`, 'metal', [0.58, 1.9, 1.5], [wardrobeX, FLOOR + 0.95, 16.4])
    for (const z of [15.95, 16.4, 16.85]) {
      box(`bunker:cabin-${cabin.id}:wardrobe-door`, 'dark', [0.035, 1.65, 0.42], [wardrobeX + 0.31, FLOOR + 0.95, z])
      box(`bunker:cabin-${cabin.id}:wardrobe-handle`, 'orange', [0.05, 0.16, 0.025], [wardrobeX + 0.34, FLOOR + 0.95, z])
    }
    const deskX = cabin.x0 + 4.35
    box(`bunker:cabin-${cabin.id}:desk`, 'wood', [1.15, 0.1, 0.72], [deskX, FLOOR + 0.78, 17.2])
    for (const dx of [-0.48, 0.48]) for (const z of [16.92, 17.48]) box(`bunker:cabin-${cabin.id}:desk-leg`, 'dark', [0.06, 0.74, 0.06], [deskX + dx, FLOOR + 0.38, z])
    box(`bunker:cabin-${cabin.id}:desk-stool`, 'metal', [0.42, 0.48, 0.42], [deskX, FLOOR + 0.24, 16.3])
    box(`bunker:cabin-${cabin.id}:wall-shelf`, 'wood', [0.85, 0.08, 0.24], [deskX, FLOOR + 1.7, 17.55])
    box(`bunker:cabin-${cabin.id}:cabinet-light`, 'orange', [0.12, 0.12, 0.06], [deskX - 0.4, FLOOR + 1.3, 17.53])
    const personalBox = buildPersonalStashBox()
    personalBox.position.set(cabin.x0 + 4.25, FLOOR + 0.012, 13.55)
    personalBox.name = `bunker:cabin-${cabin.id}:personal-box`
    X.scene.add(personalBox)
    O.meshes.push(personalBox)
    O.cols.push(X.phys.staticBox(cabin.x0 + 4.25, FLOOR + 0.38, 13.55, 0.45, 0.38, 0.29, 0, { kind: 'static', surface: 'metal' }))
    floorZone(`bunk-runner-${cabin.id}`, 'wood', cabin.x0 + 0.8, 11.2, cabin.x0 + 2.2, 14.2)
    const roomLamp = cabin.x0 + (cabin.x1 - cabin.x0) / 2
    lamp(`cabin-${cabin.id}`, roomLamp, 14.9, 2.0, 4.6, 0xffd9ad)
  }

  // Hall-mounted controls sit at the mouths of the shared rooms.
  box('bunker:radio-console', 'dark', [0.82, 0.46, 0.14], [8.1, FLOOR + 1.23, 8.22])
  box('bunker:radio-display', 'green', [0.42, 0.18, 0.025], [8.1, FLOOR + 1.29, 8.3])
  box('bunker:radio-speaker', 'metal', [0.16, 0.18, 0.025], [7.78, FLOOR + 1.28, 8.3])
  box('bunker:radio-antenna', 'metal', [0.04, 0.56, 0.04], [8.45, FLOOR + 1.62, 8.22])
  box('bunker:breaker-panel', 'metal', [0.82, 1.12, 0.14], [23.0, FLOOR + 1.1, 8.22])
  box('bunker:breaker-panel-face', 'dark', [0.58, 0.76, 0.045], [23.0, FLOOR + 1.1, 8.31])
  box('bunker:breaker-indicator', 'orange', [0.18, 0.12, 0.025], [23.0, FLOOR + 1.38, 8.33])
  box('bunker:breaker-switch', 'green', [0.12, 0.24, 0.035], [23.0, FLOOR + 0.93, 8.33])
  for (let i = 0; i < 10; i++) box('bunker:hall-hazard-stripe', i % 2 ? 'dark' : 'orange', [0.32, 0.035, 0.06], [5.5 + i * 0.42, FLOOR + 0.018, 9.12])
  lamp('spine', 15.0, 9.1, 3.2, 12.0)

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

  const switchPos = new THREE.Vector3(23.0, FLOOR + 1.1, 8.85)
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

  const ventPos = new THREE.Vector3(25.0, FLOOR + 1.25, 6.25)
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

  const showerPos = new THREE.Vector3(15.65, FLOOR + 1.064, 4.55)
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

  const radioPos = new THREE.Vector3(8.1, FLOOR + 1.23, 8.65)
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
