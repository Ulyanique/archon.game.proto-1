import * as THREE from 'three'
import type { SceneDocument, SceneObject, Vec3 } from '../../engine/scene/types'
import { applyTransform } from '../../engine/scene/view'

const round = (value: number) => Math.round(value * 1e5) / 1e5
export function localMatrix(object: SceneObject): THREE.Matrix4 {
  const node = new THREE.Object3D()
  applyTransform(node, object.position, object.rotation, object.scale)
  node.updateMatrix()
  return node.matrix
}
export function worldMatrix(document: SceneDocument, object: SceneObject): THREE.Matrix4 {
  const matrix = localMatrix(object)
  let parent = document.objects.find((item) => item.id === object.parent)
  while (parent) { matrix.premultiply(localMatrix(parent)); const next: string | undefined = parent.parent; parent = document.objects.find((item) => item.id === next) }
  return matrix
}
export function decompose(matrix: THREE.Matrix4): { position: Vec3; rotation: Vec3; scale: Vec3 } {
  const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3()
  matrix.decompose(position, quaternion, scale)
  const euler = new THREE.Euler().setFromQuaternion(quaternion, 'YXZ')
  return { position: position.toArray().map(round) as Vec3, rotation: [euler.x, euler.y, euler.z].map((value) => round(THREE.MathUtils.radToDeg(value))) as Vec3, scale: scale.toArray().map(round) as Vec3 }
}
