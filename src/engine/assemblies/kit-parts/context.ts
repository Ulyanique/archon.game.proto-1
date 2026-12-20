import * as THREE from 'three'
import type { KitKind } from '../../kit-contract'
import { Parts } from '../parts'
export interface KitMeshContext {
  p: Parts
  wood: THREE.Material
  dark: THREE.Material
  variant: number
  kind: KitKind
}
