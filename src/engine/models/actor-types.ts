import * as THREE from 'three'

export interface ActorModel {
  group: THREE.Group
  legs: THREE.Object3D[]
  arms: THREE.Object3D[]
  head?: THREE.Object3D
  pivot?: THREE.Object3D
  /** голени (сгиб в колене); для не-гуманоидов может отсутствовать */
  knees?: THREE.Object3D[]
  eye?: THREE.Mesh
  muzzle: THREE.Object3D
  height: number
  kind: string
  gun?: THREE.Object3D
}
