import * as THREE from 'three'
import { BUNKER_BED, BUNKER_FLOOR_Y, BUNKER_STASH } from '../../game/home'
import { G, useGame } from '../../game/store'
import { audio } from '../audio'
import { X } from '../ctx'
import { addInteract } from '../interact/registry'
import { mat } from '../materials'
import { buildBedDetails } from './details'
import { buildBathroomFixtures, buildKitchenUnit } from './props'
import { buildPersonalStashBox } from './fixtures/personal-stash'
import { createHomeShowerFlow, updateHomeShowerFlow } from './fixtures/shower-flow'
import type { objs } from '../interact/registry'
type ChunkObjects = ReturnType<typeof objs>

const FLOOR = BUNKER_FLOOR_Y
const CENTER_X = 8
const CENTER_Z = 8
let bunkerShowerFlow: THREE.Group | null = null

export function updateStartBunkerEffects() {
  if (!bunkerShowerFlow?.parent || X.scene.getObjectByName('bunker:shower-water-flow') !== bunkerShowerFlow) {
    bunkerShowerFlow = null
    return
  }
  const running = G().flags.home_shower_on === true
  bunkerShowerFlow.visible = running
  if (running) updateHomeShowerFlow(bunkerShowerFlow, X.now * 2.8)
}

/** Compact, sealed starter interior. All geometry and furnishing are procedural. */
export function spawnStartBunker(key: string, O: ChunkObjects) {
  if (X.interactables.some((item) => item.id === 'bunker:bed')) return
  const shell = new THREE.Group()
  shell.name = 'bunker:sealed-shell'
  const block = (name: string, color: string, size: [number, number, number], at: [number, number, number]) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat(color))
    mesh.name = name
    mesh.geometry.userData.ownedAssemblyGeometry = true
    mesh.position.set(...at)
    mesh.castShadow = true
    mesh.receiveShadow = true
    shell.add(mesh)
  }

  // 14 × 14 m reinforced concrete shell, buried below the active settlement surface.
  block('bunker:floor', 'castConcrete', [14, 0.3, 14], [CENTER_X, FLOOR - 0.15, CENTER_Z])
  block('bunker:roof', 'castConcrete', [14, 0.3, 14], [CENTER_X, FLOOR + 3.45, CENTER_Z])
  block('bunker:wall:north', 'castConcrete', [14, 3.2, 0.3], [CENTER_X, FLOOR + 1.6, 1.15])
  block('bunker:wall:south', 'castConcrete', [14, 3.2, 0.3], [CENTER_X, FLOOR + 1.6, 14.85])
  block('bunker:wall:west', 'castConcrete', [0.3, 3.2, 14], [1.15, FLOOR + 1.6, CENTER_Z])
  block('bunker:wall:east', 'castConcrete', [0.3, 3.2, 14], [14.85, FLOOR + 1.6, CENTER_Z])

  // Warm service lights and a visible emergency strip make the closed space legible, not cavernous.
  for (const [x, z] of [[4, 5], [11.8, 5], [4, 11.5], [11.8, 11.5]] as const) {
    block('bunker:ceiling-fixture', 'dark', [0.72, 0.1, 0.28], [x, FLOOR + 3.22, z])
    const light = new THREE.PointLight(0xffd39a, 4.2, 7.5, 2)
    light.position.set(x, FLOOR + 2.95, z)
    light.name = 'bunker:lamp'
    light.visible = !G().flags.bunker_lights_off
    shell.add(light)
  }
  block('bunker:emergency-strip', 'orange', [0.08, 0.04, 5.6], [1.34, FLOOR + 2.75, CENTER_Z])

  // Visible building systems: cable tray, pipes, water tank, purifier and labelled supply drums.
  block('bunker:cable-tray', 'dark', [10.8, 0.12, 0.18], [CENTER_X, FLOOR + 3.0, 1.5])
  block('bunker:water-tank', 'metal', [1.15, 1.8, 1.15], [2.5, FLOOR + 0.9, 12.2])
  block('bunker:water-tank-band', 'orange', [1.2, 0.08, 1.2], [2.5, FLOOR + 1.1, 12.2])
  block('bunker:filter', 'green', [0.45, 0.95, 0.45], [3.35, FLOOR + 0.48, 12.2])
  block('bunker:pipe-vertical', 'metal', [0.08, 1.5, 0.08], [3.1, FLOOR + 1.25, 12.2])
  block('bunker:pipe-horizontal', 'metal', [2.3, 0.08, 0.08], [4.15, FLOOR + 1.92, 12.2])
  block('bunker:generator', 'dark', [1.3, 1.2, 0.85], [12.6, FLOOR + 0.6, 3.1])
  block('bunker:generator-panel', 'green', [0.7, 0.34, 0.04], [12.6, FLOOR + 0.82, 2.65])
  block('bunker:radio-case', 'dark', [0.78, 0.4, 0.24], [11.2, FLOOR + 1.16, 4.5])
  block('bunker:radio-display', 'green', [0.38, 0.16, 0.035], [11.2, FLOOR + 1.24, 4.36])
  block('bunker:radio-speaker', 'metal', [0.2, 0.16, 0.025], [10.91, FLOOR + 1.23, 4.35])
  block('bunker:breaker-box', 'metal', [0.16, 0.9, 0.62], [14.52, FLOOR + 1.2, 4.4])
  block('bunker:breaker-face', 'dark', [0.025, 0.55, 0.38], [14.42, FLOOR + 1.2, 4.4])
  block('bunker:breaker-indicator', 'orange', [0.03, 0.08, 0.08], [14.4, FLOOR + 1.4, 4.3])
  block('bunker:vent', 'metal', [1.2, 0.5, 0.18], [8.0, FLOOR + 2.8, 1.38])

  X.scene.add(shell)
  O.meshes.push(shell)
  // Shell colliders are owned by the same chunk activation lifecycle as the meshes.
  O.cols.push(
    X.phys.staticBox(CENTER_X, FLOOR - 0.15, CENTER_Z, 7, 0.15, 7, 0, { kind: 'static', surface: 'concrete' }),
    X.phys.staticBox(CENTER_X, FLOOR + 3.45, CENTER_Z, 7, 0.15, 7, 0, { kind: 'static', surface: 'concrete' }),
    X.phys.staticBox(CENTER_X, FLOOR + 1.6, 1.15, 7, 1.6, 0.15, 0, { kind: 'static', surface: 'concrete' }),
    X.phys.staticBox(CENTER_X, FLOOR + 1.6, 14.85, 7, 1.6, 0.15, 0, { kind: 'static', surface: 'concrete' }),
    X.phys.staticBox(1.15, FLOOR + 1.6, CENTER_Z, 0.15, 1.6, 7, 0, { kind: 'static', surface: 'concrete' }),
    X.phys.staticBox(14.85, FLOOR + 1.6, CENTER_Z, 0.15, 1.6, 7, 0, { kind: 'static', surface: 'concrete' }),
  )

  // Reuse the apartment's existing procedural bed, kitchen and bathroom assemblies.
  const bed = buildBedDetails()
  bed.position.set(BUNKER_BED.x, FLOOR, BUNKER_BED.z)
  bed.name = 'bunker:bed-furnishing'
  X.scene.add(bed)
  O.meshes.push(bed)
  const kitchen = buildKitchenUnit()
  kitchen.position.set(5.1, FLOOR, 3.0)
  kitchen.name = 'bunker:kitchen'
  X.scene.add(kitchen)
  O.meshes.push(kitchen)
  const bathroom = buildBathroomFixtures()
  bathroom.position.set(4.0, FLOOR, 11.0)
  bathroom.name = 'bunker:bathroom'
  bunkerShowerFlow = createHomeShowerFlow()
  bunkerShowerFlow.name = 'bunker:shower-water-flow'
  bathroom.add(bunkerShowerFlow)
  X.scene.add(bathroom)
  O.meshes.push(bathroom)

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

  const switchPos = new THREE.Vector3(13.9, FLOOR + 1.2, 4.4)
  addInteract(key, {
    id: 'bunker:power', kind: 'device', radius: 1.1, pos: () => switchPos,
    prompt: () => G().flags.bunker_lights_off ? 'Включить свет в бункере' : 'Выключить свет в бункере',
    act: () => {
      const off = !G().flags.bunker_lights_off
      useGame.setState({ flags: { ...G().flags, bunker_lights_off: off } })
      for (const child of shell.children) if (child instanceof THREE.PointLight) child.visible = !off
      audio.sfx('click')
      G().note(off ? 'Аварийный режим освещения' : 'Освещение бункера включено', 'info')
    },
  })

  const showerPos = new THREE.Vector3(5.2, FLOOR + 1.15, 11.0)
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

  const radioPos = new THREE.Vector3(11.2, FLOOR + 1.2, 4.15)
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
