import type { objs } from '../../interact/registry'
import type * as THREE from 'three'

export interface ResidentialPlacementContext {
  key: string
  O: ReturnType<typeof objs>
  addObj: (obj: THREE.Object3D, x: number, y: number, z: number, ry?: number, name?: string) => THREE.Object3D
}
