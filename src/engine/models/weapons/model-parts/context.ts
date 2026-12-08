import * as THREE from 'three'
import type { WeaponDef } from '../../../../game/data'
export interface WeaponModelContext {
  w: WeaponDef
  g: THREE.Group
  body: THREE.Material
  dark: THREE.Material
  steel: THREE.Material
  wood: THREE.Material
  skin: THREE.Material
  add: (o: THREE.Mesh) => THREE.Mesh
  muzzle: THREE.Object3D
}
