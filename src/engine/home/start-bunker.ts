import * as THREE from 'three'
import { G } from '../../game/store'
import { X } from '../ctx'
import type { objs } from '../interact/registry'
import { buildBunkerAirlock } from './bunker/airlock'
import { buildShaftCurb, spawnBunkerShaft } from './bunker/shaft'
import { buildBunkerCabins } from './bunker/cabins'
import { buildBunkerHallControls } from './bunker/controls'
import { buildBunkerGalley } from './bunker/galley'
import { createBunkerGeometry } from './bunker/geometry'
import { registerBunkerInteractions } from './bunker/interactions'
import { buildBunkerLayout } from './bunker/layout'
import { buildBunkerPlant } from './bunker/plant'
import { buildBunkerVentilation } from './bunker/ventilation'
import { buildBunkerWashroom } from './bunker/washroom'
import { resetBunkerLighting, updateBunkerLighting } from './bunker/lighting'
import { updateHomeShowerFlow } from './fixtures/shower-flow'
import { BUNKER_DEEP_Y, collectDeepMeshes, setDeepMeshesSurfaceMode, type DeepMesh } from './bunker/deep-shadow'
import { buildBunkerCirculationServices } from './bunker/environment/circulation-services'
import { buildBunkerUtilityFittings } from './bunker/environment/utility-fittings'
import { buildBunkerWashroomDrainage } from './bunker/environment/washroom-drainage'
import { buildBunkerShellLining } from './bunker/environment/shell-lining'
import { buildBunkerGalleyDressing } from './bunker/environment/galley-dressing'
import { buildBunkerSafetyEquipment } from './bunker/environment/safety-equipment'
import { buildBunkerVentDuctHardware } from './bunker/environment/vent-duct-hardware'
import { buildBunkerWashroomAccessories } from './bunker/environment/washroom-accessories'

type ChunkObjects = ReturnType<typeof objs>
let bunkerShowerFlow: THREE.Group | null = null
let bunkerVentRotors: THREE.Group[] = []
/** Глубокие меши оболочки: без castShadow при игре на поверхности (см. bunker/deep-shadow.ts). */
let bunkerDeepMeshes: DeepMesh[] = []
let bunkerDeepSurfaceMode: boolean | null = null

export function updateStartBunkerEffects() {
  if (!X.scene.getObjectByName('bunker:architecture')) {
    bunkerShowerFlow = null
    bunkerVentRotors = []
    bunkerDeepMeshes = []
    bunkerDeepSurfaceMode = null
    resetBunkerLighting()
    return
  }
  // Камера над землёй — глубокие меши без castShadow, под землёй — исходные тени.
  const cameraY = X.camera?.position.y
  if (cameraY !== undefined && bunkerDeepMeshes.length > 0) {
    const surface = cameraY >= BUNKER_DEEP_Y
    if (surface !== bunkerDeepSurfaceMode) {
      bunkerDeepSurfaceMode = surface
      setDeepMeshesSurfaceMode(bunkerDeepMeshes, surface)
    }
  }
  const supply = Number(G().flags.power ?? 0.35)
  updateBunkerLighting(X.now, supply, G().flags.bunker_lights_off === true)
  const ventilationOn = G().flags.bunker_vent_off !== true && supply > 0.04
  for (const rotor of bunkerVentRotors) rotor.rotation.z = ventilationOn ? X.now * 1.4 : 0
  if (!bunkerShowerFlow?.parent || X.scene.getObjectByName('bunker:shower-water-flow') !== bunkerShowerFlow) {
    bunkerShowerFlow = null
    return
  }
  const running = G().flags.home_shower_on === true
  bunkerShowerFlow.visible = running
  if (running) updateHomeShowerFlow(bunkerShowerFlow, X.now * 2.8)
}

/** Assemble independently-owned bunker modules under a single streamed chunk root. */
export function spawnStartBunker(key: string, O: ChunkObjects) {
  if (X.interactables.some((item) => item.id === 'bunker:bed')) return
  bunkerVentRotors = []
  resetBunkerLighting()
  const shell = new THREE.Group()
  shell.name = 'bunker:architecture'
  const geometry = createBunkerGeometry(shell, O)

  buildBunkerLayout(geometry)
  buildBunkerAirlock(geometry)
  spawnBunkerShaft(key)
  buildShaftCurb(geometry)
  buildBunkerGalley(geometry, O)
  buildBunkerGalleyDressing(geometry)
  bunkerShowerFlow = buildBunkerWashroom(geometry, O)
  buildBunkerPlant(geometry)
  bunkerVentRotors = [buildBunkerVentilation(geometry)]
  buildBunkerCabins(geometry, O)
  buildBunkerHallControls(geometry)
  buildBunkerUtilityFittings(geometry)
  buildBunkerWashroomDrainage(geometry)
  buildBunkerCirculationServices(geometry)
  buildBunkerShellLining(geometry)
  buildBunkerSafetyEquipment(geometry)
  buildBunkerVentDuctHardware(geometry)
  buildBunkerWashroomAccessories(geometry)

  X.scene.add(shell)
  bunkerDeepMeshes = collectDeepMeshes(shell)
  bunkerDeepSurfaceMode = null
  O.meshes.push(shell)
  X.lightBudget?.adopt(shell)
  registerBunkerInteractions(key)
  updateBunkerLighting(X.now, Number(G().flags.power ?? 0.35), G().flags.bunker_lights_off === true)
}
