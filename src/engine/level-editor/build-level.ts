import * as THREE from 'three'
import type { KitKind } from '../kit-contract'
import type { Physics } from '../physics'
import type { LevelBehavior, LevelDocument, LevelObject, LevelQuest, Vec3Tuple } from './document'
import { wallColliderSections, wallEndpointExtensions, wallEndpointMiterProfiles, wallOpeningDoorPlacement } from './wall'
import { assertProceduralModelPatchCompatible, inspectProceduralModelPatch } from './source-patch'
import { migrateProceduralModelPatch } from './source-patch-migrations'
import { inspectProceduralModelSourceComponents } from './model-source'
import { kitMesh } from '../assemblies/kit'
import { barrelMesh } from '../models/props/barrel'
import { crateMesh } from '../models/props/crate'
import { spawnEnemy, spawnNpc } from '../actors'
import { spawnSpec } from '../interact/spawning'
import type { Spec } from '../sites'
import { advanceQuest, applyEffects, flag, registerQuestDefinitions, setFlag } from '../../game/logic'
import type { QuestDef } from '../../game/story'
import { G, useGame } from '../../game/store'
import { buggyModel } from '../vehicles/buggy/model'
import { boatModel } from '../vehicles/boat/model'

/** Create one independently selectable level object using a primitive or a procedural game assembly. */
export function createLevelObjectVisual(object: LevelObject, editorPreview = false, wallExtensions = { start: 0, end: 0 }, wallMiterProfiles: { start?: [number, number]; end?: [number, number] } = {}) {
  let visual: THREE.Object3D
  if (object.assembly?.source) {
    const sourceId = object.assembly.source.id
    const source = sourceId === 'vehicle:buggy' ? buggyModel() : boatModel()
    let parts: LevelObject[]
    try {
      const manifest = inspectProceduralModelSourceComponents(sourceId, source.group.children.map((component) => component.name))
      if (manifest.missing.length || manifest.unregistered.length || manifest.duplicate.length) {
        throw new Error(`Procedural model source manifest mismatch for ${sourceId}: missing [${manifest.missing.join(', ')}], unregistered [${manifest.unregistered.join(', ')}], duplicate [${manifest.duplicate.join(', ')}]. Update the source revision and add an explicit patch migration.`)
      }
      const migrated = migrateProceduralModelPatch(sourceId, object.assembly.source.revision, object.assembly.parts)
      parts = migrated.parts
      assertProceduralModelPatchCompatible(inspectProceduralModelPatch(source.group, sourceId, parts, object.assembly.materials))
    } catch (error) { source.dispose(); throw error }
    source.group.userData.levelEditorManaged = true
    source.group.userData.levelEditorDispose = source.dispose
    for (const part of parts) {
      if (!part.runtimeComponent) { source.group.add(createLevelObjectVisual(part)); continue }
      const component = source.group.children.find((candidate) => candidate.name === part.runtimeComponent)
      if (!component) { source.dispose(); throw new Error(`Unknown ${object.assembly.source.id} model component: ${part.runtimeComponent}`) }
      component.position.set(...part.position)
      component.rotation.set(...part.rotation)
      component.scale.set(...part.scale)
      const material = part.materialId ? object.assembly.materials?.find((item) => item.id === part.materialId) : undefined
      if (material || part.color || part.roughness !== undefined || part.metalness !== undefined) component.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return
        const paint = (sourceMaterial: THREE.Material) => {
          const target = sourceMaterial.clone() as THREE.Material & { color?: THREE.Color; roughness?: number; metalness?: number }
          target.name = `level-editor:${object.id}:${part.id}:${sourceMaterial.name || 'material'}`
          if (material && target.color) target.color.set(material.color)
          else if (part.color && target.color) target.color.set(part.color)
          if (material) { target.roughness = material.roughness; target.metalness = material.metalness }
          else {
            if (part.roughness !== undefined && typeof target.roughness === 'number') target.roughness = part.roughness
            if (part.metalness !== undefined && typeof target.metalness === 'number') target.metalness = part.metalness
          }
          return target
        }
        node.material = Array.isArray(node.material) ? node.material.map(paint) : paint(node.material)
      })
    }
    visual = source.group
  } else if (object.assembly) {
    const group = new THREE.Group()
    for (const part of object.assembly.parts) {
      const material = part.materialId ? object.assembly.materials?.find((item) => item.id === part.materialId) : undefined
      const resolvedPart = material ? { ...part, color: material.color, roughness: material.roughness, metalness: material.metalness, materialId: undefined } : part
      group.add(createLevelObjectVisual(resolvedPart))
    }
    visual = group
  } else if (object.wall) {
    const shape = new THREE.Shape()
    const wallStart = -0.5 - (wallMiterProfiles.start ? 0 : wallExtensions.start) / object.scale[0]
    const wallEnd = 0.5 + (wallMiterProfiles.end ? 0 : wallExtensions.end) / object.scale[0]
    shape.moveTo(wallStart, -0.5); shape.lineTo(wallEnd, -0.5); shape.lineTo(wallEnd, 0.5); shape.lineTo(wallStart, 0.5); shape.closePath()
    for (const opening of object.wall.openings) {
      const left = -0.5 + opening.offset
      const right = left + opening.width
      const bottom = -0.5 + opening.sill
      const top = bottom + opening.height
      const hole = new THREE.Path()
      hole.moveTo(left, bottom); hole.lineTo(left, top); hole.lineTo(right, top); hole.lineTo(right, bottom); hole.closePath()
      shape.holes.push(hole)
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1, steps: 1, bevelEnabled: false, curveSegments: 1 })
    geometry.translate(0, 0, -0.5)
    const position = geometry.getAttribute('position')
    for (let index = 0; index < position.count; index++) {
      const x = position.getX(index)
      const z = position.getZ(index)
      const depthWeight = z + 0.5
      const startProfile = wallMiterProfiles.start
      const endProfile = wallMiterProfiles.end
      if (startProfile && Math.abs(x + 0.5) < 1e-6) position.setX(index, x + (startProfile[0] * (1 - depthWeight) + startProfile[1] * depthWeight) / object.scale[0])
      else if (endProfile && Math.abs(x - 0.5) < 1e-6) position.setX(index, x + (endProfile[0] * (1 - depthWeight) + endProfile[1] * depthWeight) / object.scale[0])
    }
    if (wallMiterProfiles.start || wallMiterProfiles.end) {
      position.needsUpdate = true
      geometry.computeVertexNormals()
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
    }
    geometry.userData.ownedAssemblyGeometry = true
    const wallGroup = new THREE.Group()
    wallGroup.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: 'level-editor:wall-with-openings', color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide })))
    const glazedWindows = object.wall.openings.filter((opening) => opening.kind === 'window' && opening.window)
    if (glazedWindows.length) {
      const frameGeometry = new THREE.BoxGeometry(1, 1, 1); frameGeometry.userData.ownedAssemblyGeometry = true
      const frameMaterial = new THREE.MeshStandardMaterial({ name: `level-editor:${object.id}:window-frame`, color: '#59636a', roughness: 0.48, metalness: 0.58 })
      const frames = new THREE.InstancedMesh(frameGeometry, frameMaterial, glazedWindows.length * 8)
      frames.name = `${object.id}:window-frames`
      let frameIndex = 0
      const matrix = new THREE.Matrix4()
      const placeFrame = (x: number, y: number, z: number, width: number, height: number, depth: number) => {
        matrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(width, height, depth))
        frames.setMatrixAt(frameIndex++, matrix)
      }
      const glassGeometry = new THREE.BoxGeometry(1, 1, 1); glassGeometry.userData.ownedAssemblyGeometry = true
      const glassMaterial = new THREE.MeshStandardMaterial({ name: `level-editor:${object.id}:window-glass`, color: '#8fa9b0', roughness: 0.16, metalness: 0.06, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
      const glass = new THREE.InstancedMesh(glassGeometry, glassMaterial, glazedWindows.length)
      glass.name = `${object.id}:window-panes`; glass.renderOrder = 2
      for (let index = 0; index < glazedWindows.length; index++) {
        const opening = glazedWindows[index]
        const left = -0.5 + opening.offset
        const right = left + opening.width
        const bottom = -0.5 + opening.sill
        const top = bottom + opening.height
        const centerX = (left + right) / 2
        const centerY = (bottom + top) / 2
        const frameX = Math.min(0.015, opening.width * 0.08)
        const frameY = Math.min(0.015, opening.height * 0.08)
        const frameDepth = 0.12
        for (const z of [-0.36, 0.36]) {
          placeFrame(left + frameX / 2, centerY, z, frameX, opening.height, frameDepth)
          placeFrame(right - frameX / 2, centerY, z, frameX, opening.height, frameDepth)
          placeFrame(centerX, bottom + frameY / 2, z, opening.width, frameY, frameDepth)
          placeFrame(centerX, top - frameY / 2, z, opening.width, frameY, frameDepth)
        }
        matrix.compose(new THREE.Vector3(centerX, centerY, 0), new THREE.Quaternion(), new THREE.Vector3(opening.width - frameX * 2, opening.height - frameY * 2, 0.14))
        glass.setMatrixAt(index, matrix)
      }
      frames.instanceMatrix.needsUpdate = true; glass.instanceMatrix.needsUpdate = true
      frames.renderOrder = 1
      wallGroup.add(frames, glass)
    }
    if (editorPreview) for (const opening of object.wall.openings) {
      if (!opening.door) continue
      const leafGeometry = new THREE.BoxGeometry(opening.width * 0.92, opening.height * 0.98, 0.12)
      leafGeometry.userData.ownedAssemblyGeometry = true
      const leaf = new THREE.Mesh(leafGeometry, new THREE.MeshStandardMaterial({ name: `level-editor:${object.id}:${opening.id}:door-preview`, color: '#626d73', roughness: 0.58, metalness: 0.42 }))
      leaf.name = `${opening.id}:door-preview`
      leaf.position.set(-0.5 + opening.offset + opening.width / 2, -0.5 + opening.sill + opening.height / 2, 0.28)
      wallGroup.add(leaf)
    }
    visual = wallGroup
  } else if (object.model === 'box') {
    const geometry = new THREE.BoxGeometry(1, 1, 1)
    geometry.userData.ownedAssemblyGeometry = true
    visual = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: 'level-editor:box', color: '#ffffff', roughness: 0.8 }))
  } else if (object.model === 'cylinder') {
    const geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 24)
    geometry.userData.ownedAssemblyGeometry = true
    visual = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: 'level-editor:cylinder', color: '#ffffff', roughness: 0.55, metalness: 0.25 }))
  } else if (object.model === 'sphere') {
    const geometry = new THREE.SphereGeometry(0.5, 24, 16)
    geometry.userData.ownedAssemblyGeometry = true
    visual = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: 'level-editor:sphere', color: '#ffffff', roughness: 0.7 }))
  } else if (object.model === 'barrel') visual = barrelMesh(object.variant ?? 'rust')
  else if (object.model === 'crate') {
    visual = crateMesh(1, object.variant ?? 'rust')
    if (visual instanceof THREE.Mesh) visual.geometry.userData.ownedAssemblyGeometry = true
  } else if (object.model === 'pointLight') {
    visual = new THREE.PointLight(object.color ?? '#ffd49a', object.lightIntensity ?? 2, object.lightDistance ?? 12)
  } else if (object.model === 'spotLight') {
    const group = new THREE.Group()
    const light = new THREE.SpotLight(object.color ?? '#ffd49a', object.lightIntensity ?? 2, object.lightDistance ?? 12, THREE.MathUtils.degToRad(object.lightAngle ?? 35), object.lightPenumbra ?? 0.3, 2)
    const target = new THREE.Object3D(); target.position.set(0, 0, -1)
    group.add(light, target); light.target = target; visual = group
  } else visual = kitMesh(object.model as KitKind)

  const root = new THREE.Group()
  root.name = object.name
  root.userData.levelObjectId = object.id
  visual.name = `${object.id}:model`
  visual.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    node.castShadow = object.castShadow ?? true; node.receiveShadow = object.receiveShadow ?? true
    const ownMaterial = (material: THREE.Material) => {
      const owned = material.name.startsWith('level-editor:') ? material : material.clone()
      const colorMaterial = owned as THREE.Material & { color?: THREE.Color; roughness?: number; metalness?: number }
      const sourceColor = colorMaterial.color ? `#${colorMaterial.color.getHexString()}` : undefined
      const baseColor = (owned.userData.levelEditorBaseColor as string | undefined) ?? sourceColor
      if (baseColor) owned.userData.levelEditorBaseColor = baseColor
      owned.name = `level-editor:${object.id}:${material.name || 'material'}`
      if (object.color && colorMaterial.color && baseColor) colorMaterial.color.set(baseColor).multiply(new THREE.Color(object.color))
      if (object.roughness !== undefined && typeof colorMaterial.roughness === 'number') colorMaterial.roughness = object.roughness
      if (object.metalness !== undefined && typeof colorMaterial.metalness === 'number') colorMaterial.metalness = object.metalness
      return owned
    }
    node.material = Array.isArray(node.material) ? node.material.map(ownMaterial) : ownMaterial(node.material)
  })
  root.add(visual)
  root.position.set(...object.position)
  root.rotation.set(...object.rotation)
  root.scale.set(...object.scale)
  return root
}

export function buildLevelScene(document: LevelDocument, scene: THREE.Scene, physics: Physics) {
  const root = new THREE.Group()
  root.name = `editor-level:${document.name}`
  const colliders: ReturnType<Physics['staticBox']>[] = []
  for (const object of document.objects) {
    if (object.behavior) continue // Native actors and interactives spawn through their gameplay systems.
    const sharedMaterial = object.materialId ? document.materials?.find((material) => material.id === object.materialId) : undefined
    const renderedObject = sharedMaterial ? { ...object, color: sharedMaterial.color, roughness: sharedMaterial.roughness, metalness: sharedMaterial.metalness } : object
    const extensions = object.wall ? wallEndpointExtensions(object, document.objects) : { start: 0, end: 0 }
    const miterProfiles = object.wall ? wallEndpointMiterProfiles(object, document.objects) : {}
    root.add(createLevelObjectVisual(renderedObject, false, extensions, miterProfiles))
  }
  scene.add(root)
  root.updateMatrixWorld(true)
  const authoredById = new Map(document.objects.map((object) => [object.id, object]))
  for (const object of root.children) {
    const authored = authoredById.get(object.userData.levelObjectId as string)
    if (authored?.collider === false || authored?.model === 'pointLight' || authored?.model === 'spotLight') continue
    const bounds = new THREE.Box3().setFromObject(object)
    if (bounds.isEmpty()) continue
    const center = bounds.getCenter(new THREE.Vector3())
    const size = bounds.getSize(new THREE.Vector3())
    if (size.x < 0.02 || size.y < 0.02 || size.z < 0.02) continue
    if (authored?.wall) {
      const yaw = authored.rotation[1]
      const cosine = Math.cos(yaw)
      const sine = Math.sin(yaw)
      const extensions = wallEndpointExtensions(authored, document.objects)
      const miterProfiles = wallEndpointMiterProfiles(authored, document.objects)
      if (miterProfiles.start || miterProfiles.end) {
        const wallVisual = object.getObjectByName(`${authored.id}:model`)
        const wallMeshes: THREE.Mesh[] = []
        wallVisual?.traverse((node) => { if (node instanceof THREE.Mesh) wallMeshes.push(node) })
        const wallMesh = wallMeshes[0]
        if (wallMesh) {
          const geometry = wallMesh.geometry
          const position = geometry.getAttribute('position')
          const vertices = new Float32Array(position.count * 3)
          const worldPoint = new THREE.Vector3()
          for (let index = 0; index < position.count; index++) {
            worldPoint.fromBufferAttribute(position, index).applyMatrix4(wallMesh.matrixWorld)
            vertices[index * 3] = worldPoint.x; vertices[index * 3 + 1] = worldPoint.y; vertices[index * 3 + 2] = worldPoint.z
          }
          const sourceIndices = geometry.index?.array
          const indices = sourceIndices ? Uint32Array.from(sourceIndices) : Uint32Array.from({ length: position.count }, (_, index) => index)
          colliders.push(physics.staticTrimesh(vertices, indices, { kind: 'static', surface: 'concrete', ref: object.userData.levelObjectId }))
          const glazing = wallColliderSections(authored.scale, authored.wall.openings)
            .filter((section) => section.halfZ < authored.scale[2] / 2 - 1e-6)
          for (const section of glazing) {
            const x = authored.position[0] + cosine * section.centerX
            const y = authored.position[1] + section.centerY
            const z = authored.position[2] - sine * section.centerX
            colliders.push(physics.staticBox(x, y, z, section.halfX, section.halfY, section.halfZ, yaw, { kind: 'static', surface: 'concrete', ref: object.userData.levelObjectId }))
          }
          continue
        }
      }
      for (const section of wallColliderSections(authored.scale, authored.wall.openings, extensions.start, extensions.end)) {
        const x = authored.position[0] + cosine * section.centerX
        const y = authored.position[1] + section.centerY
        const z = authored.position[2] - sine * section.centerX
        colliders.push(physics.staticBox(x, y, z, section.halfX, section.halfY, section.halfZ, yaw, { kind: 'static', surface: 'concrete', ref: object.userData.levelObjectId }))
      }
    } else if (authored?.model === 'box' && !authored.assembly) {
      // Authoring boxes have a known local cuboid; keep collider rotation aligned with the mesh instead of using its looser world AABB.
      colliders.push(physics.staticBox(authored.position[0], authored.position[1], authored.position[2], Math.abs(authored.scale[0]) / 2, Math.abs(authored.scale[1]) / 2, Math.abs(authored.scale[2]) / 2, authored.rotation[1], { kind: 'static', surface: 'concrete', ref: object.userData.levelObjectId }))
    } else {
      colliders.push(physics.staticBox(center.x, center.y, center.z, size.x / 2, size.y / 2, size.z / 2, 0, { kind: 'static', surface: 'concrete', ref: object.userData.levelObjectId }))
    }
  }
  return { root, colliders }
}

export function registerLevelQuests(quests: LevelQuest[] = []) {
  const definitions: Record<string, QuestDef> = Object.fromEntries(quests.map(({ id, title, cat, desc, stages, outcomes, marker }) => [id, { title, cat, desc, stages, ...(outcomes ? { outcomes } : {}), ...(marker ? { marker: () => [marker[0], marker[1]] as [number, number] } : {}) }]))
  return registerQuestDefinitions(definitions)
}

export interface EditorLevelTrigger {
  id: string
  scope: string
  position: Vec3Tuple
  behavior: LevelBehavior
  radius: number
  fired: boolean
}

/** Spawn authored behavior through native game systems to preserve AI, dialogue, interactions and collision. */
export function spawnLevelBehaviors(document: LevelDocument, chunkKey = `editor-level:${document.name}`) {
  const actors = []
  const triggers: EditorLevelTrigger[] = []
  for (const object of document.objects) {
    const behavior = object.behavior
    if (!behavior) continue
    if (behavior.kind === 'trigger') {
      triggers.push({ id: `${chunkKey}:${object.id}`, scope: document.name, position: [...object.position], behavior: { ...behavior }, radius: behavior.radius ?? 2.5, fired: false })
      continue
    }
    const spec: Spec = {
      id: `${chunkKey}:${object.id}`,
      k: behavior.kind,
      x: object.position[0],
      y: object.position[1] - (behavior.kind === 'door' ? (behavior.height ?? 2.2) / 2 : behavior.kind === 'container' ? 0.6 * (behavior.scale ?? 1) : behavior.kind === 'terminal' ? 0.75 * (behavior.scale ?? 1) : behavior.kind === 'device' ? 0.65 * (behavior.scale ?? 1) : behavior.kind === 'lift' ? 0.15 : 0),
      z: object.position[2],
      name: object.name,
      ry: object.rotation[1],
      ...(behavior.kind === 'enemy' ? {
        type: behavior.id, scale: behavior.scale ?? 1, hp: behavior.hp, raid: behavior.raid, alert: behavior.alert, wander: behavior.wander,
        ...(behavior.patrol ? { patrol: behavior.patrol.map(([dx, dz]) => [object.position[0] + dx, object.position[2] + dz]) } : {}),
      } : {}),
      ...(behavior.kind === 'npc' ? { npc: behavior.id, scale: behavior.scale ?? 1, hp: behavior.hp, hostile: behavior.hostile, generic: behavior.generic, node: behavior.dialogueNode, dialogueText: behavior.dialogueText, dialogueGraph: behavior.dialogueGraph, npcProfile: behavior.npcProfile, npcLoot: behavior.npcLoot } : {}),
      ...(behavior.kind === 'pickup' ? { item: behavior.id, n: behavior.amount ?? 1 } : {}),
      ...(behavior.kind === 'prop' ? { type: behavior.id, kind: behavior.variant ?? 'rust', size: behavior.scale ?? 1 } : {}),
      ...(behavior.kind === 'door' ? {
        mode: behavior.doorMode ?? 'hinge', variant: behavior.doorVariant ?? 'human', swing: behavior.swing ?? 1,
        w: behavior.width ?? 1.2, h: behavior.height ?? 2.2, defaultOpen: behavior.defaultOpen ?? false,
        ...(behavior.locked ? { lock: { pick: behavior.lockDifficulty ?? 35, ...(behavior.keyItem ? { key: behavior.keyItem } : {}) } } : {}),
      } : {}),
      ...(behavior.kind === 'container' ? { loot: behavior.loot ?? [['f_ration', 1]], scale: behavior.scale ?? 1 } : {}),
      ...(behavior.kind === 'terminal' ? { term: behavior.terminalDef ? `${chunkKey}:${object.id}` : behavior.id, termDef: behavior.terminalDef, scale: behavior.scale ?? 1 } : {}),
      ...(behavior.kind === 'device' ? { dev: behavior.id, node: 'door', scale: behavior.scale ?? 1 } : {}),
      ...(behavior.kind === 'lift' ? { y1: object.position[1] + (behavior.travel ?? 2.7) + 0.15, size: behavior.size ?? 2.4 } : {}),
    }
    if (behavior.kind === 'enemy' || behavior.kind === 'npc') {
      const actor = behavior.kind === 'enemy' ? spawnEnemy(spec, chunkKey) : spawnNpc(spec, chunkKey)
      if (actor) {
        actor.yaw = object.rotation[1]
        actor.prevYaw = actor.yaw
        actors.push(actor)
      }
    } else spawnSpec(spec, chunkKey)
  }
  for (const wall of document.objects) {
    if (!wall.wall) continue
    for (const opening of wall.wall.openings) {
      if (!opening.door) continue
      const placement = wallOpeningDoorPlacement(wall.position, wall.rotation, wall.scale, opening)
      spawnSpec({
        id: `${chunkKey}:${wall.id}:${opening.id}:door`, k: 'door',
        x: placement.position[0], y: placement.position[1], z: placement.position[2], ry: placement.yaw,
        w: placement.width, h: placement.height, mode: 'hinge', variant: 'human', swing: 1, defaultOpen: false,
        name: `${wall.name} · дверь`,
      }, chunkKey)
    }
  }
  return { chunkKey, actors, triggers }
}

function executeLevelLogicGraph(graph: NonNullable<LevelBehavior['graph']>, scope: string) {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]))
  const pending = [graph.entry]
  const visited = new Set<string>()
  const scopedFlag = (name: string) => `editor-level:${scope}:${name}`
  for (let steps = 0; pending.length && steps < 96; steps++) {
    const id = pending.shift()!
    if (visited.has(id)) continue
    visited.add(id)
    const node = nodes.get(id)
    if (!node) continue
    let output: 'exec' | 'true' | 'false' = 'exec'
    switch (node.type) {
      case 'event.proximity': break
      case 'condition.flag': output = flag(scopedFlag(node.flag!)) === node.expected ? 'true' : 'false'; break
      case 'action.message': G().note(node.text!, 'info'); break
      case 'action.heal': applyEffects([{ t: 'heal' }]); break
      case 'action.setFlag': setFlag(scopedFlag(node.flag!), true); break
      case 'action.questStage': advanceQuest(node.target!, node.stage!); break
      case 'action.effects': applyEffects(node.effects!); break
      case 'action.terminal': useGame.setState({ terminal: { id: node.target! } }); break
    }
    for (const link of graph.links) if (link.from === id && (link.output ?? 'exec') === output) pending.push(link.to)
  }
}

export function stepLevelTriggers(triggers: EditorLevelTrigger[], player: THREE.Vector3) {
  for (const trigger of triggers) {
    if (trigger.fired) continue
    const [x, y, z] = trigger.position
    if ((x - player.x) ** 2 + (y - player.y) ** 2 + (z - player.z) ** 2 > 2.5 ** 2) continue
    const scopedFlag = (name: string) => `editor-level:${trigger.scope}:${name}`
    if (trigger.behavior.requiresFlag && !flag(scopedFlag(trigger.behavior.requiresFlag))) continue
    trigger.fired = true
    if (trigger.behavior.graph) { executeLevelLogicGraph(trigger.behavior.graph, trigger.scope); continue }
    if (trigger.behavior.id === 'message') G().note(trigger.behavior.text || 'Событие активировано', 'info')
    else if (trigger.behavior.id === 'terminal' && trigger.behavior.target) useGame.setState({ terminal: { id: trigger.behavior.target } })
    else if (trigger.behavior.id === 'heal') applyEffects([{ t: 'heal' }])
    else if (trigger.behavior.id === 'set_flag' && trigger.behavior.flag) setFlag(scopedFlag(trigger.behavior.flag), true)
    else if (trigger.behavior.id === 'quest_stage' && trigger.behavior.target && trigger.behavior.stage) advanceQuest(trigger.behavior.target, trigger.behavior.stage)
    else if (trigger.behavior.id === 'effects' && trigger.behavior.effects) applyEffects(trigger.behavior.effects)
  }
}

export function disposeLevelScene(scene: THREE.Scene, physics: Physics, built: ReturnType<typeof buildLevelScene>) {
  scene.remove(built.root)
  for (const collider of built.colliders) physics.removeCollider(collider)
  built.root.traverse((node) => { if (node.userData.levelEditorManaged) (node.userData.levelEditorDispose as (() => void) | undefined)?.() })
  built.root.traverse((node) => {
    let owner = node.parent
    while (owner && !owner.userData.levelEditorManaged) owner = owner.parent
    if (!(node instanceof THREE.Mesh)) return
    if (owner) {
      if (Array.isArray(node.material)) node.material.filter((material) => material.name.startsWith('level-editor:')).forEach((material) => material.dispose())
      else if (node.material.name.startsWith('level-editor:')) node.material.dispose()
      return
    }
    if (node.geometry.userData.ownedAssemblyGeometry) node.geometry.dispose()
    if (Array.isArray(node.material)) node.material.filter((material) => material.name.startsWith('level-editor:')).forEach((material) => material.dispose())
    else if (node.material.name.startsWith('level-editor:')) node.material.dispose()
  })
}
