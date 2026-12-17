import * as THREE from 'three'
import type { KitKind } from '../kit-contract'
import type { Physics } from '../physics'
import type { LevelDocument, LevelObject } from './document'
import { kitMesh } from '../assemblies/kit'

/** Create one independently selectable level object using a primitive or a procedural game assembly. */
export function createLevelObjectVisual(object: LevelObject) {
  let visual: THREE.Object3D
  if (object.model === 'box') {
    const geometry = new THREE.BoxGeometry(1, 1, 1)
    geometry.userData.ownedAssemblyGeometry = true
    visual = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: 'level-editor:box', color: object.color ?? '#8d948c', roughness: 0.8 }))
  } else if (object.model === 'cylinder') {
    const geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 24)
    geometry.userData.ownedAssemblyGeometry = true
    visual = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: 'level-editor:cylinder', color: object.color ?? '#c77938', roughness: 0.55, metalness: 0.25 }))
  } else if (object.model === 'sphere') {
    const geometry = new THREE.SphereGeometry(0.5, 24, 16)
    geometry.userData.ownedAssemblyGeometry = true
    visual = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: 'level-editor:sphere', color: object.color ?? '#78906a', roughness: 0.7 }))
  } else visual = kitMesh(object.model as KitKind)

  const root = new THREE.Group()
  root.name = object.name
  root.userData.levelObjectId = object.id
  visual.name = `${object.id}:model`
  visual.traverse((node) => {
    if (node instanceof THREE.Mesh) { node.castShadow = true; node.receiveShadow = true }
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
    const model = createLevelObjectVisual(object)
    root.add(model)
  }
  scene.add(root)
  root.updateMatrixWorld(true)
  for (const object of root.children) {
    const bounds = new THREE.Box3().setFromObject(object)
    if (bounds.isEmpty()) continue
    const center = bounds.getCenter(new THREE.Vector3())
    const size = bounds.getSize(new THREE.Vector3())
    if (size.x < 0.02 || size.y < 0.02 || size.z < 0.02) continue
    colliders.push(physics.staticBox(center.x, center.y, center.z, size.x / 2, size.y / 2, size.z / 2, 0, { kind: 'static', surface: 'concrete', ref: object.userData.levelObjectId }))
  }
  return { root, colliders }
}

export function disposeLevelScene(scene: THREE.Scene, physics: Physics, built: ReturnType<typeof buildLevelScene>) {
  scene.remove(built.root)
  for (const collider of built.colliders) physics.removeCollider(collider)
  built.root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    if (node.geometry.userData.ownedAssemblyGeometry) node.geometry.dispose()
    if (Array.isArray(node.material)) node.material.filter((material) => material.name.startsWith('level-editor:')).forEach((material) => material.dispose())
    else if (node.material.name.startsWith('level-editor:')) node.material.dispose()
  })
}
