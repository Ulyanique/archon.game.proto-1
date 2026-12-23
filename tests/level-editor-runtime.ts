import './stubs'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { buildLevelScene, disposeLevelScene, registerLevelQuests } from '../src/engine/level-editor/build-level'
import { ProceduralModelPatchConflictError } from '../src/engine/level-editor/source-patch'
import { inspectProceduralModelSourceComponents } from '../src/engine/level-editor/model-source'
import { buggyModel } from '../src/engine/vehicles/buggy/model'
import { boatModel } from '../src/engine/vehicles/boat/model'
import { Physics } from '../src/engine/physics'
import { stepLevelTriggers } from '../src/engine/level-editor/build-level'
import { applyLevelEnvironment } from '../src/engine/level-editor/environment'
import { DEFAULT_LEVEL_START_STATE, resolveLevelSpawnYaw, resolveLevelStartState } from '../src/engine/level-editor/start-state'
import { X } from '../src/engine/ctx'
import { useGame } from '../src/game/store'
import { setFlag } from '../src/game/logic'
import { QUESTS } from '../src/game/story'
import { getTerm } from '../src/ui/Overlays/hacking/resolver'
import { choiceViews, chooseDialogue, currentNode, openAuthoredDialogue, openCustomDialogue, questMarkers } from '../src/game/logic'
import type { LevelDocument } from '../src/engine/level-editor/document'

for (const [id, build] of [['vehicle:buggy', buggyModel], ['vehicle:boat', boatModel]] as const) {
  const source = build()
  const manifest = inspectProceduralModelSourceComponents(id, source.group.children.map((component) => component.name))
  assert.deepEqual(manifest, { sourceId: id, missing: [], unregistered: [], duplicate: [] }, `${id} generator root components match its revisioned source manifest`)
  source.dispose()
}

assert.deepEqual(resolveLevelStartState(), DEFAULT_LEVEL_START_STATE, 'authored playtest inherits the standard game start conditions by default')
assert.equal(resolveLevelSpawnYaw(90), Math.PI / 2, 'authored spawn direction converts degrees to the runtime yaw')
assert.equal(resolveLevelSpawnYaw(), 0, 'legacy documents keep the default spawn direction')
assert.deepEqual(resolveLevelStartState({ time: 22.5, power: 0.8, radiation: 35 }), { time: 22.5, power: 0.8, radiation: 35 }, 'authored start conditions resolve into runtime time, power and radiation values')
const physics = await Physics.create()
const scene = new THREE.Scene()
const environmentScene = new THREE.Scene()
const previousFog = new THREE.FogExp2('#354657', 0.012)
environmentScene.fog = previousFog
const environmentAtmo = {
  fog: new THREE.FogExp2('#9a9384', 0.0046),
  amb: new THREE.AmbientLight('#9fb0c0', 0.3),
  sun: new THREE.DirectionalLight('#ffe6c4', 1.5),
  hemi: new THREE.HemisphereLight('#ffffff', '#444444', 0.8),
}
;(X as unknown as { scene: THREE.Scene; atmo: typeof environmentAtmo }).scene = environmentScene
;(X as unknown as { scene: THREE.Scene; atmo: typeof environmentAtmo }).atmo = environmentAtmo
const restoreEnvironment = applyLevelEnvironment({ fogColor: '#112233', fogDensity: 0.02, ambientColor: '#abcdef', ambientIntensity: 1.4, sunColor: '#fedcba', sunIntensity: 2.2, hemiColor: '#123456', groundColor: '#654321', hemiIntensity: 3.1 })
assert.equal(environmentScene.fog, environmentAtmo.fog, 'authored atmosphere installs the runtime fog')
assert.equal(environmentAtmo.fog.color.getHexString(), '112233')
assert.equal(environmentAtmo.fog.density, 0.02)
assert.equal(environmentAtmo.amb.intensity, 1.4)
assert.equal(environmentAtmo.sun.color.getHexString(), 'fedcba')
assert.equal(environmentAtmo.hemi.groundColor.getHexString(), '654321')
restoreEnvironment()
assert.equal(environmentScene.fog, previousFog, 'level cleanup restores the original scene fog object')
assert.equal(environmentAtmo.fog.color.getHexString(), '9a9384')
assert.equal(environmentAtmo.fog.density, 0.0046)
assert.equal(environmentAtmo.amb.intensity, 0.3)
assert.equal(environmentAtmo.sun.intensity, 1.5)
assert.equal(environmentAtmo.hemi.intensity, 0.8)
const terminalOverride = { title: 'Мой терминал', header: 'Уровневый узел', entries: [{ id: 'entry', title: 'Запись', body: 'Авторский текст.' }] }
assert.equal(getTerm('admin', terminalOverride), terminalOverride, 'authored terminal data takes precedence over catalog screens')
const document: LevelDocument = {
  version: 1, name: 'runtime-test', spawn: [0, 0, 0],
  materials: [{ id: 'painted_steel', name: 'Окрашенная сталь', color: '#465b70', roughness: 0.32, metalness: 0.72 }],
  objects: [
    { id: 'floor', name: 'floor', model: 'box', position: [0, -0.15, 0], rotation: [0, 0, 0], scale: [8, 0.3, 8], color: '#777777' },
    { id: 'wall', name: 'wall', model: 'box', position: [0, 1.5, -3.8], rotation: [0, 0, 0], scale: [8, 3, 0.4], color: '#888888', materialId: 'painted_steel' },
    { id: 'diagonal-wall', name: 'diagonal wall', model: 'box', position: [25, 1.5, 0], rotation: [0, Math.PI / 4, 0], scale: [4, 3, 0.2] },
    { id: 'wall-door', name: 'wall with door', model: 'box', position: [50, 1.5, 0], rotation: [0, 0, 0], scale: [4, 3, 0.2], wall: { version: 1, openings: [{ id: 'door_1', kind: 'door', offset: 0.4, width: 0.2, height: 0.7, sill: 0 }] } },
    { id: 'wall-window', name: 'wall with window opening', model: 'box', position: [55, 1.5, 0], rotation: [0, 0, 0], scale: [4, 3, 0.2], wall: { version: 1, openings: [{ id: 'window_1', kind: 'window', offset: 0.35, width: 0.3, height: 0.3, sill: 0.3 }] } },
    { id: 'wall-glazed-window', name: 'wall with glazed window', model: 'box', position: [60, 1.5, 0], rotation: [0, 0, 0], scale: [4, 3, 0.2], wall: { version: 1, openings: [{ id: 'window_2', kind: 'window', offset: 0.35, width: 0.3, height: 0.3, sill: 0.3, window: true }] } },
    { id: 'barrel', name: 'barrel', model: 'barrel', variant: 'fuel', position: [10, 0.9, 10], rotation: [0, 0, 0], scale: [0.8, 1, 0.8] },
    { id: 'crate', name: 'crate', model: 'crate', variant: 'mil', position: [12, 0.5, 10], rotation: [0, 0, 0], scale: [1, 1, 1] },
    { id: 'decoration', name: 'non-colliding decoration', model: 'sphere', position: [20, 3, 20], rotation: [0, 0, 0], scale: [1, 1, 1], collider: false, roughness: 0.15, metalness: 0.85, castShadow: false, receiveShadow: false },
    { id: 'lamp', name: 'authored point light', model: 'pointLight', position: [30, 4, 30], rotation: [0, 0, 0], scale: [1, 1, 1], color: '#ffd49a', lightIntensity: 4, lightDistance: 15 },
    { id: 'spot', name: 'authored spotlight', model: 'spotLight', position: [35, 5, 30], rotation: [0, 0, 0], scale: [1, 1, 1], color: '#ffe0b0', lightIntensity: 3, lightDistance: 20, lightAngle: 45, lightPenumbra: 0.6 },
    { id: 'assembly', name: 'saved workbench', model: 'box', position: [40, 0, 40], rotation: [0, 0.4, 0], scale: [1, 1, 1], assembly: { version: 1, name: 'workbench-module', materials: [{ id: 'wood', name: 'Wood', color: '#604020', roughness: 0.7, metalness: 0.1 }], parts: [{ id: 'top', name: 'Workbench top', model: 'box', position: [0, 1, 0], rotation: [0, 0, 0], scale: [2, 0.2, 1], materialId: 'wood' }, { id: 'leg', name: 'Workbench leg', model: 'box', position: [0.8, 0.5, 0.3], rotation: [0, 0, 0], scale: [0.2, 1, 0.2], color: '#888888' }] } },
    { id: 'npc', name: 'npc', model: 'box', position: [2, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], behavior: { kind: 'npc', id: 'bollard' } },
    { id: 'door', name: 'door', model: 'box', position: [3, 1.1, 0], rotation: [0, 0, 0], scale: [1, 1, 1], behavior: { kind: 'door', id: 'hinged' } },
    { id: 'cache', name: 'cache', model: 'box', position: [4, 0.6, 0], rotation: [0, 0, 0], scale: [1, 1, 1], behavior: { kind: 'container', id: 'supply' } },
    { id: 'terminal', name: 'terminal', model: 'box', position: [5, 0.75, 0], rotation: [0, 0, 0], scale: [1, 1, 1], behavior: { kind: 'terminal', id: 'admin' } },
    { id: 'device', name: 'device', model: 'box', position: [6, 0.65, 0], rotation: [0, 0, 0], scale: [1, 1, 1], behavior: { kind: 'device', id: 'jobs' } },
    { id: 'lift', name: 'lift', model: 'box', position: [8, 0.15, 0], rotation: [0, 0, 0], scale: [1, 1, 1], behavior: { kind: 'lift', id: 'cargo' } },
    { id: 'trigger', name: 'trigger', model: 'box', position: [9, 1, 0], rotation: [0, 0, 0], scale: [1, 1, 1], behavior: { kind: 'trigger', id: 'message', text: 'Triggered' } },
  ],
}
const built = buildLevelScene(document, scene, physics)
assert.equal(scene.getObjectByName('editor-level:runtime-test'), built.root)
assert.equal(built.root.children.length, 12, 'each placed model and inline assembly keeps an independent root')
assert.equal(built.colliders.length, 18, 'walls with doors and windows decompose into solid panels and glazing colliders')
const assemblyPart = built.root.getObjectByName('top:model') as THREE.Mesh
assert.ok(assemblyPart instanceof THREE.Mesh, 'inline model parts are built by the runtime level scene')
assert.equal((assemblyPart.material as THREE.MeshStandardMaterial).color.getHexString(), '604020', 'assembly-owned materials resolve when the level is built')
const assemblyWorldBounds = new THREE.Box3().setFromObject(built.root.getObjectByName('assembly:model')!)
assert.ok(assemblyWorldBounds.min.x > 38 && assemblyWorldBounds.max.x < 42, 'assembly parts inherit the placed level object transform')
const sharedMaterialMesh = built.root.getObjectByName('wall:model') as THREE.Mesh
const sharedMaterialRuntime = sharedMaterialMesh.material as THREE.MeshStandardMaterial
assert.equal(sharedMaterialRuntime.color.getHexString(), '465b70', 'shared material base color is used by the runtime preview')
assert.equal(sharedMaterialRuntime.roughness, 0.32, 'shared material roughness reaches the runtime preview')
assert.equal(sharedMaterialRuntime.metalness, 0.72, 'shared material metalness reaches the runtime preview')
const authoredMaterial = built.root.getObjectByName('decoration:model') as THREE.Mesh
assert.equal((authoredMaterial.material as THREE.MeshStandardMaterial).roughness, 0.15, 'authored roughness reaches runtime material')
assert.equal((authoredMaterial.material as THREE.MeshStandardMaterial).metalness, 0.85, 'authored metalness reaches runtime material')
assert.equal(authoredMaterial.castShadow, false, 'authored object can opt out of casting shadows')
assert.equal(authoredMaterial.receiveShadow, false, 'authored object can opt out of receiving shadows')
const pointLight = built.root.getObjectByName('lamp:model') as THREE.PointLight
assert.ok(pointLight instanceof THREE.PointLight, 'authored light is created in the runtime level scene')
assert.equal(pointLight.intensity, 4)
assert.equal(pointLight.distance, 15)
const spotlights: THREE.SpotLight[] = []
built.root.getObjectByName('spot:model')?.traverse((node) => { if (node instanceof THREE.SpotLight) spotlights.push(node) })
const spotlight = spotlights[0]
assert.ok(spotlight, 'authored spotlight is created in the runtime level scene')
assert.equal(spotlight.intensity, 3)
assert.equal(spotlight.distance, 20)
assert.equal(spotlight.angle, THREE.MathUtils.degToRad(45))
assert.equal(spotlight.penumbra, 0.6)
physics.step()
const floorHit = physics.raycast(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0), 4)
assert.ok(floorHit && floorHit.owner?.ref === 'floor', 'spawn ray hits the authored floor collider')
const wallHit = physics.raycast(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0, -1), 5)
assert.ok(wallHit && wallHit.owner?.ref === 'wall', 'playtest ray hits the authored wall collider')
const diagonalWallHit = physics.raycast(new THREE.Vector3(25 + 2 * Math.sin(Math.PI / 4), 1.5, 2 * Math.cos(Math.PI / 4)), new THREE.Vector3(-Math.sin(Math.PI / 4), 0, -Math.cos(Math.PI / 4)), 4)
assert.ok(diagonalWallHit && diagonalWallHit.owner?.ref === 'diagonal-wall', 'rotated wall mesh keeps a matching oriented runtime collider')
assert.equal(physics.raycast(new THREE.Vector3(25, 1.5, 1.3), new THREE.Vector3(0, 0, 1), 1), null, 'rotated wall collider does not fill the empty corners of its world AABB')
const doorHoleRay = new THREE.Raycaster(new THREE.Vector3(50, 1.5, 1), new THREE.Vector3(0, 0, -1), 0, 2)
assert.equal(doorHoleRay.intersectObject(built.root.getObjectByName('wall-door:model')!, true).length, 0, 'wall render mesh leaves the authored doorway open')
const solidWallRay = new THREE.Raycaster(new THREE.Vector3(48.5, 1.5, 1), new THREE.Vector3(0, 0, -1), 0, 2)
assert.ok(solidWallRay.intersectObject(built.root.getObjectByName('wall-door:model')!, true).length > 0, 'wall render mesh remains solid beside the doorway')
assert.equal(physics.raycast(new THREE.Vector3(50, 1.5, 1), new THREE.Vector3(0, 0, -1), 2), null, 'player physics can pass through the authored doorway')
const doorSideHit = physics.raycast(new THREE.Vector3(48.5, 1.5, 1), new THREE.Vector3(0, 0, -1), 2)
assert.ok(doorSideHit && doorSideHit.owner?.ref === 'wall-door', 'wall collider panels still block movement beside the doorway')
assert.equal(physics.raycast(new THREE.Vector3(55, 1.3, 1), new THREE.Vector3(0, 0, -1), 2), null, 'window opening remains passable at its authored height')
const windowSillHit = physics.raycast(new THREE.Vector3(55, 0.5, 1), new THREE.Vector3(0, 0, -1), 2)
assert.ok(windowSillHit && windowSillHit.owner?.ref === 'wall-window', 'window sill remains solid below the opening')
const windowLintelHit = physics.raycast(new THREE.Vector3(55, 2.5, 1), new THREE.Vector3(0, 0, -1), 2)
assert.ok(windowLintelHit && windowLintelHit.owner?.ref === 'wall-window', 'window lintel remains solid above the opening')
const glassHit = physics.raycast(new THREE.Vector3(60, 1.3, 1), new THREE.Vector3(0, 0, -1), 2)
assert.ok(glassHit && glassHit.owner?.ref === 'wall-glazed-window', 'installed glazing adds a thin runtime collision pane')
const glazedMeshRay = new THREE.Raycaster(new THREE.Vector3(60, 1.3, 1), new THREE.Vector3(0, 0, -1), 0, 2)
assert.ok(glazedMeshRay.intersectObject(built.root.getObjectByName('wall-glazed-window:model')!, true).length > 0, 'installed window frame and glass are visible runtime geometry')
assert.equal(physics.raycast(new THREE.Vector3(20, 6, 20), new THREE.Vector3(0, -1, 0), 6), null, 'non-colliding decoration stays visual only')
disposeLevelScene(scene, physics, built)
assert.equal(scene.getObjectByName('editor-level:runtime-test'), undefined)
assert.equal(physics.raycast(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, -1, 0), 4), null, 'scene cleanup removes physics colliders')
const cornerPhysics = await Physics.create()
const cornerScene = new THREE.Scene()
const cornerDocument: LevelDocument = {
  version: 1, name: 'wall-corner-test', spawn: [0, 0, 0],
  objects: [
    { id: 'corner-horizontal', name: 'Corner horizontal', model: 'box', position: [0, 1.5, 0], rotation: [0, 0, 0], scale: [4, 3, 0.2], wall: { version: 1, openings: [
      { id: 'miter-door', kind: 'door', offset: 0.3875, width: 0.225, height: 0.7, sill: 0 },
      { id: 'miter-window', kind: 'window', offset: 0.1, width: 0.2, height: 0.4, sill: 0.3, window: true },
    ] } },
    { id: 'corner-perpendicular', name: 'Corner perpendicular', model: 'box', position: [2, 1.5, 1], rotation: [0, -Math.PI / 2, 0], scale: [2, 3, 0.2], wall: { version: 1, openings: [] } },
  ],
}
const cornerBuilt = buildLevelScene(cornerDocument, cornerScene, cornerPhysics)
cornerPhysics.step()
const cornerMeshRay = new THREE.Raycaster(new THREE.Vector3(2.02, 4, -0.08), new THREE.Vector3(0, -1, 0), 0, 4)
assert.ok(cornerMeshRay.intersectObject(cornerBuilt.root, true).length > 0, 'mitered runtime wall meshes meet without an open corner gap')
const cornerPhysicsHit = cornerPhysics.raycast(new THREE.Vector3(2.02, 3.5, -0.08), new THREE.Vector3(0, -1, 0), 4)
assert.ok(cornerPhysicsHit, 'runtime wall collider follows the mitered corner geometry')
const cornerSideHit = cornerPhysics.raycast(new THREE.Vector3(1, 1.5, -0.5), new THREE.Vector3(0, 0, 1), 2)
assert.ok(cornerSideHit && cornerSideHit.owner?.ref === 'corner-horizontal', 'mitered trimesh collider still blocks traversal through the wall body')
const miterDoorRay = new THREE.Raycaster(new THREE.Vector3(0, 1.5, 1), new THREE.Vector3(0, 0, -1), 0, 2)
assert.equal(miterDoorRay.intersectObject(cornerBuilt.root, true).length, 0, 'mitered wall mesh preserves a distant door opening')
assert.equal(cornerPhysics.raycast(new THREE.Vector3(0, 1.5, 1), new THREE.Vector3(0, 0, -1), 2), null, 'mitered trimesh collider preserves the door opening')
const miterWindowRay = new THREE.Raycaster(new THREE.Vector3(-1.2, 1.5, 1), new THREE.Vector3(0, 0, -1), 0, 2)
assert.ok(miterWindowRay.intersectObject(cornerBuilt.root, true).length > 0, 'mitered wall mesh retains the installed window pane')
assert.ok(cornerPhysics.raycast(new THREE.Vector3(-1.2, 1.5, 1), new THREE.Vector3(0, 0, -1), 2), 'mitered wall collider keeps thin window glazing collision')
const outsideMiterRay = new THREE.Raycaster(new THREE.Vector3(2.11, 4, -0.05), new THREE.Vector3(0, -1, 0), 0, 4)
assert.equal(outsideMiterRay.intersectObject(cornerBuilt.root, true).length, 0, 'mitered corner remains within the authored wall footprint')
assert.equal(cornerPhysics.raycast(new THREE.Vector3(2.11, 3.5, -0.05), new THREE.Vector3(0, -1, 0), 4), null, 'miter collider does not block outside the authored wall footprint')
disposeLevelScene(cornerScene, cornerPhysics, cornerBuilt)
const teePhysics = await Physics.create()
const teeScene = new THREE.Scene()
const teeDocument: LevelDocument = {
  version: 1, name: 'wall-tee-test', spawn: [0, 0, 0],
  objects: [
    { id: 'tee-main', name: 'Continuous wall', model: 'box', position: [0, 1.5, 0], rotation: [0, 0, 0], scale: [4, 3, 0.2], wall: { version: 1, openings: [{ id: 'side-door', kind: 'door', offset: 0.1, width: 0.225, height: 0.7, sill: 0 }] } },
    { id: 'tee-branch', name: 'Branch wall', model: 'box', position: [0, 1.5, -1], rotation: [0, -Math.PI / 2, 0], scale: [2, 3, 0.2], wall: { version: 1, openings: [] } },
  ],
}
const teeBuilt = buildLevelScene(teeDocument, teeScene, teePhysics)
teePhysics.step()
const teeBranchBounds = new THREE.Box3().setFromObject(teeBuilt.root.getObjectByName('tee-branch:model')!)
assert.ok(Math.abs(teeBranchBounds.max.z + 0.1) < 1e-6, 'T-branch mesh stops flush at the near face of its continuous wall')
const teeBranchHit = teePhysics.raycast(new THREE.Vector3(0, 1.5, -0.5), new THREE.Vector3(0, 0, 1), 2)
assert.ok(teeBranchHit && teeBranchHit.owner?.ref === 'tee-branch', 'T-branch trimesh collider matches the flush branch geometry')
const teeBaseDoorRay = new THREE.Raycaster(new THREE.Vector3(-1.15, 1.5, 1), new THREE.Vector3(0, 0, -1), 0, 2)
assert.equal(teeBaseDoorRay.intersectObject(teeBuilt.root, true).length, 0, 'T-joint geometry leaves a distant door opening in the base wall clear')
assert.equal(teePhysics.raycast(new THREE.Vector3(-1.15, 1.5, 1), new THREE.Vector3(0, 0, -1), 2), null, 'T-joint and base-wall colliders preserve that door opening')
disposeLevelScene(teeScene, teePhysics, teeBuilt)
const sourceBuggy: LevelDocument = {
  version: 1, name: 'source-buggy-test', spawn: [0, 0, 0],
  objects: [{ id: 'buggy', name: 'Editable buggy', model: 'box', position: [2, 0, 3], rotation: [0, 0, 0], scale: [1, 1, 1], assembly: { version: 1, name: 'buggy-custom', source: { id: 'vehicle:buggy' }, parts: [
    { id: 'shell', name: 'Body shell', model: 'box', runtimeComponent: 'body-shell', position: [0.25, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    { id: 'front-wheel', name: 'Front wheel', model: 'box', runtimeComponent: 'wheel:0', position: [-0.71, -0.27, 0.96], rotation: [0, 0, 0], scale: [1, 1, 1] },
    { id: 'custom-bumper-bolt', name: 'Custom bumper detail', model: 'sphere', position: [0, 0, 2], rotation: [0, 0, 0], scale: [0.12, 0.12, 0.12] },
  ] } }],
}
const sourceBuilt = buildLevelScene(sourceBuggy, scene, physics)
const sourceRoot = sourceBuilt.root.getObjectByName('buggy:model')!
assert.ok(sourceRoot.getObjectByName('body-shell'))
assert.deepEqual(sourceRoot.getObjectByName('body-shell')!.position.toArray(), [0.25, 0, 0], 'runtime source components apply saved transforms')
assert.ok(sourceRoot.getObjectByName('wheel:0'), 'wheel component remains independently transformable')
assert.ok(sourceRoot.getObjectByName('custom-bumper-bolt:model'), 'standard authored parts can extend a runtime source assembly')
disposeLevelScene(scene, physics, sourceBuilt)
assert.equal(scene.getObjectByName('editor-level:source-buggy-test'), undefined, 'runtime source model and owned resources release with the level')
const incompatibleSourcePatch = structuredClone(sourceBuggy)
incompatibleSourcePatch.name = 'source-conflict-test'
incompatibleSourcePatch.objects[0]!.assembly!.parts[0]!.runtimeComponent = 'removed-generator-component'
assert.throws(() => buildLevelScene(incompatibleSourcePatch, scene, physics), (error: unknown) => {
  assert.ok(error instanceof ProceduralModelPatchConflictError)
  assert.equal(error.report.sourceId, 'vehicle:buggy')
  assert.deepEqual(error.report.missing, ['removed-generator-component'])
  return true
}, 'playtest fails with a structured migration conflict instead of applying an orphaned patch')
assert.equal(scene.getObjectByName('editor-level:source-conflict-test'), undefined, 'a conflicted level preview never partially enters the scene')
assert.equal(incompatibleSourcePatch.objects[0]!.assembly!.parts[0]!.runtimeComponent, 'removed-generator-component', 'failed preview preserves the original serialized patch anchor')
const collidingMigration = structuredClone(sourceBuggy)
collidingMigration.name = 'source-migration-collision-test'
collidingMigration.objects[0]!.assembly!.source = { id: 'vehicle:buggy', revision: 1 }
collidingMigration.objects[0]!.assembly!.parts.push(
  { id: 'legacy-needle', name: 'Legacy needle override', model: 'box', runtimeComponent: 'speed-needle', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  { id: 'current-needle', name: 'Current needle override', model: 'box', runtimeComponent: 'speedometer-needle', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
)
assert.throws(() => buildLevelScene(collidingMigration, scene, physics), (error: unknown) => {
  assert.ok(error instanceof ProceduralModelPatchConflictError)
  assert.deepEqual(error.report.duplicateOverrides, ['speedometer-needle'], 'a migration collision remains a conflict, never last-writer-wins')
  return true
}, 'an explicit anchor rename cannot silently overwrite an existing authored target override')
assert.equal(collidingMigration.objects[0]!.assembly!.parts[3]!.runtimeComponent, 'speed-needle', 'failed migration preview keeps the serialized legacy anchor unchanged')
assert.equal(scene.getObjectByName('editor-level:source-migration-collision-test'), undefined)
const sourceBoat: LevelDocument = {
  version: 1, name: 'source-boat-test', spawn: [0, 0, 0],
  objects: [{ id: 'boat', name: 'Editable boat', model: 'box', position: [0, 0, 0], rotation: [0, 0.2, 0], scale: [1, 1, 1], assembly: { version: 1, name: 'boat-custom', source: { id: 'vehicle:boat' }, parts: [
    { id: 'hull', name: 'Hull', model: 'box', runtimeComponent: 'hull', position: [0.1, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
    { id: 'outboard', name: 'Outboard motor', model: 'box', runtimeComponent: 'outboard', position: [0, 0, -2.4], rotation: [0, 0.1, 0], scale: [1, 1, 1] },
  ] } }],
}
const boatBuilt = buildLevelScene(sourceBoat, scene, physics)
const boatRoot = boatBuilt.root.getObjectByName('boat:model')!
assert.deepEqual(boatRoot.getObjectByName('hull')!.position.toArray(), [0.1, 0, 0])
assert.deepEqual(boatRoot.getObjectByName('outboard')!.rotation.toArray(), [0, 0.1, 0, 'XYZ'])
disposeLevelScene(scene, physics, boatBuilt)
assert.equal(scene.getObjectByName('editor-level:source-boat-test'), undefined)
const trigger = { id: 'trigger-once', scope: 'runtime-test', position: [0, 0, 0] as [number, number, number], radius: 2.5, behavior: { kind: 'trigger' as const, id: 'message', text: 'Событие уровня' }, fired: false }
const notesBefore = useGame.getState().notes.length
stepLevelTriggers([trigger], new THREE.Vector3(0, 0, 0))
stepLevelTriggers([trigger], new THREE.Vector3(0, 0, 0))
assert.equal(trigger.fired, true)
assert.equal(useGame.getState().notes.length, notesBefore + 1, 'proximity event fires once')
assert.equal(useGame.getState().notes.at(-1)?.text, 'Событие уровня')
const terminalTrigger = { id: 'trigger-terminal', scope: 'runtime-test', position: [1, 0, 0] as [number, number, number], radius: 2.5, behavior: { kind: 'trigger' as const, id: 'terminal', target: 'admin' }, fired: false }
stepLevelTriggers([terminalTrigger], new THREE.Vector3(1, 0, 0))
assert.deepEqual(useGame.getState().terminal, { id: 'admin' }, 'trigger opens selected terminal')
useGame.setState({ flags: {} })
const gated = { id: 'trigger-gated', scope: 'runtime-test', position: [2, 0, 0] as [number, number, number], radius: 2.5, behavior: { kind: 'trigger' as const, id: 'message', text: 'Флаг получен', requiresFlag: 'switch_on' }, fired: false }
const setter = { id: 'trigger-setter', scope: 'runtime-test', position: [2, 0, 0] as [number, number, number], radius: 2.5, behavior: { kind: 'trigger' as const, id: 'set_flag', flag: 'switch_on' }, fired: false }
stepLevelTriggers([gated], new THREE.Vector3(2, 0, 0))
assert.equal(gated.fired, false, 'trigger stays pending while required local flag is absent')
stepLevelTriggers([gated, setter], new THREE.Vector3(2, 0, 0))
assert.equal(useGame.getState().flags['editor-level:runtime-test:switch_on'], true, 'authored flag is namespaced to the level')
stepLevelTriggers([gated], new THREE.Vector3(2, 0, 0))
assert.equal(gated.fired, true, 'conditional trigger activates after its flag is set')
const blueprint = {
  version: 1 as const,
  entry: 'event_1',
  nodes: [
    { id: 'event_1', type: 'event.proximity' as const, position: [40, 80] as [number, number] },
    { id: 'check_1', type: 'condition.flag' as const, position: [320, 80] as [number, number], flag: 'blueprint_gate', expected: true },
    { id: 'open_1', type: 'action.message' as const, position: [620, 20] as [number, number], text: 'Blueprint: открыт' },
    { id: 'closed_1', type: 'action.message' as const, position: [620, 180] as [number, number], text: 'Blueprint: закрыт' },
  ],
  links: [
    { id: 'link_1', from: 'event_1', to: 'check_1' },
    { id: 'link_2', from: 'check_1', to: 'open_1', output: 'true' as const },
    { id: 'link_3', from: 'check_1', to: 'closed_1', output: 'false' as const },
  ],
}
setFlag('editor-level:runtime-test:blueprint_gate', false)
const graphTrigger = { id: 'trigger-blueprint', scope: 'runtime-test', position: [10, 0, 0] as [number, number, number], radius: 2.5, behavior: { kind: 'trigger' as const, id: 'message', text: 'Legacy path', graph: blueprint }, fired: false }
stepLevelTriggers([graphTrigger], new THREE.Vector3(10, 0, 0))
assert.equal(useGame.getState().notes.at(-1)?.text, 'Blueprint: закрыт', 'Blueprint condition follows the false output')
const graphTriggerTrue = { ...graphTrigger, id: 'trigger-blueprint-true', fired: false }
setFlag('editor-level:runtime-test:blueprint_gate', true)
stepLevelTriggers([graphTriggerTrue], new THREE.Vector3(10, 0, 0))
assert.equal(useGame.getState().notes.at(-1)?.text, 'Blueprint: открыт', 'Blueprint condition follows the true output and executes linked action')
useGame.setState({ quests: {} })
const questTrigger = { id: 'trigger-quest', scope: 'runtime-test', position: [3, 0, 0] as [number, number, number], radius: 2.5, behavior: { kind: 'trigger' as const, id: 'quest_stage', target: 'side_form27', stage: 'robot' }, fired: false }
stepLevelTriggers([questTrigger], new THREE.Vector3(3, 0, 0))
assert.equal(useGame.getState().quests.side_form27?.stage, 'robot', 'authored event advances the selected game quest')
useGame.setState({ money: 25 })
const effectTrigger = { id: 'trigger-effects', scope: 'runtime-test', position: [4, 0, 0] as [number, number, number], radius: 2.5, behavior: { kind: 'trigger' as const, id: 'effects', effects: [{ t: 'money' as const, n: 20 }] }, fired: false }
stepLevelTriggers([effectTrigger], new THREE.Vector3(4, 0, 0))
stepLevelTriggers([effectTrigger], new THREE.Vector3(4, 0, 0))
assert.equal(useGame.getState().money, 45, 'generic level event applies native game effects exactly once')
const unregisterQuest = registerLevelQuests([{ id: 'editor_runtime_quest', title: 'Путь к шлюзу', cat: 'Уровневый', desc: 'Проверка авторского квеста.', stages: { start: 'Найти терминал.', opened: 'Шлюз открыт.' }, outcomes: { success: 'Уровень пройден.' }, marker: [14, -6] }])
assert.ok(QUESTS.editor_runtime_quest, 'level quest is registered in the standard quest catalog during playtest')
const authoredQuestTrigger = { id: 'trigger-authored-quest', scope: 'runtime-test', position: [3, 0, 0] as [number, number, number], radius: 2.5, behavior: { kind: 'trigger' as const, id: 'quest_stage', target: 'editor_runtime_quest', stage: 'start' }, fired: false }
stepLevelTriggers([authoredQuestTrigger], new THREE.Vector3(3, 0, 0))
assert.equal(useGame.getState().quests.editor_runtime_quest?.stage, 'start', 'level trigger can activate a level-authored quest')
assert.deepEqual(questMarkers().find((marker) => marker.title === 'Путь к шлюзу'), { x: 14, z: -6, title: 'Путь к шлюзу' }, 'level-authored quest marker appears in the standard map marker system')
unregisterQuest()
assert.equal(QUESTS.editor_runtime_quest, undefined, 'level quest catalog entry is removed during preview cleanup')
assert.equal(useGame.getState().quests.editor_runtime_quest, undefined, 'level quest progress is cleaned up with its preview')
openCustomDialogue('bollard', 'Авторский охранник', 'Текст диалога задан прямо в документе уровня.')
assert.equal(currentNode()?.who, 'Авторский охранник')
assert.equal(currentNode() && (typeof currentNode()!.t === 'string' ? currentNode()!.t : ''), 'Текст диалога задан прямо в документе уровня.')
useGame.setState({ dialogue: null, flags: {}, money: 100 })
openAuthoredDialogue('bollard', {
  entry: 'hello',
  nodes: {
    hello: { text: 'Вы пришли за пропуском?', speaker: 'Капитан', choices: [{ text: 'Да, вот знак.', next: 'admitted', setFlag: 'editor_guard_pass', effects: [{ t: 'money', n: 7 }, { t: 'msg', text: 'Постовой принял знак.' }] }, { text: 'Нет.', end: true, requiresFlag: 'may_leave', check: { skill: 'speech', difficulty: 30, id: 'editor_guard_check' }, partial: 'farewell', fail: 'farewell' }] },
    admitted: { text: 'Проходите.', choices: [{ text: 'Спасибо.', next: 'farewell' }] },
    farewell: { text: 'Берегите себя.', choices: [] },
  },
}, 'Постовой', 'Караульный')
assert.equal(useGame.getState().dialogue?.displayRole, 'Караульный', 'authored NPC profile role is carried into dialogue UI state')
assert.equal(currentNode()?.who, 'Капитан', 'authored dialogue can override the speaker per node')
assert.equal(currentNode()?.c.length, 2, 'authored nodes expose their branching responses')
assert.equal(choiceViews().length, 1, 'flag-gated response is hidden until its flag is set')
useGame.setState({ flags: { may_leave: true } })
assert.equal(choiceViews().length, 2, 'flag-gated response becomes available after the flag is set')
assert.equal(choiceViews()[1].choice.check?.diff, 30, 'authored skill checks use the standard dialogue challenge system')
useGame.setState({ flags: {} })
chooseDialogue(0)
assert.equal(useGame.getState().flags.editor_guard_pass, true, 'authored dialogue choices can set persistent game flags')
assert.equal(useGame.getState().money, 107, 'authored dialogue choices can apply standard game effects')
assert.equal(currentNode()?.t, 'Проходите.', 'authored choice advances to its referenced node')
chooseDialogue(0)
assert.equal(currentNode()?.t, 'Берегите себя.', 'dialogue can continue through multiple authored branches')
useGame.setState({ dialogue: null, flags: {} })
openAuthoredDialogue('bollard', {
  entry: 'challenge',
  nodes: {
    challenge: { text: 'Докажите, что вы заслужили пропуск.', choices: [{ text: 'Попытаться убедить.', next: 'passed', partial: 'partial', fail: 'failed', check: { skill: 'speech', difficulty: 100, id: 'editor_forced_failure' }, failEffects: [{ t: 'money', n: -3 }] }] },
    passed: { text: 'Успех', choices: [] },
    partial: { text: 'Частичный успех', choices: [] },
    failed: { text: 'Постовой отказал.', choices: [] },
  },
})
const originalRandom = Math.random
Math.random = () => 0
try { chooseDialogue(0) } finally { Math.random = originalRandom }
assert.equal(currentNode()?.t, 'Постовой отказал.', 'skill-check failure follows its authored outcome edge')
assert.equal(useGame.getState().money, 104, 'failure-specific effects apply only on the failed outcome')
useGame.setState({ dialogue: null })
console.log('level editor playtest geometry, interactions, authored branching dialogue, conditional triggers, quest events and cleanup passed')
