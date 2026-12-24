import * as THREE from 'three'

export interface ActorModel {
  group: THREE.Group
  legs: THREE.Object3D[]
  arms: THREE.Object3D[]
  head?: THREE.Object3D
  pivot?: THREE.Object3D
  /** голени (сгиб в колене); для не-гуманоидов может отсутствовать */
  knees?: THREE.Object3D[]
  /** Предплечья: сгиб в локте. */
  elbows?: THREE.Object3D[]
  /** Насколько вскинуто оружие, 0–1: меняется плавно между кадрами. */
  aim?: number
  eye?: THREE.Mesh
  muzzle: THREE.Object3D
  height: number
  kind: string
  gun?: THREE.Object3D
  /** Переключает подробную и дальнюю геометрию; повторный вызов с тем же значением ничего не стоит. */
  distant?: (far: boolean) => void
}
