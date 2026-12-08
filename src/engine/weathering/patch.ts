import * as THREE from 'three'
import { wearMaterial } from './material'
import { type WearKind } from './pixels'

/** Не меняет родительские материалы или общую геометрию. Поза — в локальных метрах. */
export function wearPatch(kind: WearKind, w: number, h: number, pos: number[], rot: number[] = [], variant = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wearMaterial(kind, variant))
  mesh.name = 'wear:' + kind
  mesh.position.set(pos[0], pos[1], pos[2])
  mesh.rotation.set(rot[0] ?? 0, rot[1] ?? 0, rot[2] ?? 0, 'YXZ')
  mesh.castShadow = false
  mesh.receiveShadow = true
  mesh.renderOrder = 1
  // Эта геометрия собственная; пакетировщик может перенести её и освободить исходник.
  mesh.userData.ownedAssemblyGeometry = true
  return mesh
}
