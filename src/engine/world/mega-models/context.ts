import * as THREE from 'three'
import { type Mega } from '../../terrain'
export interface GenerationContext {
  m: Mega
  r: () => number
  sil: THREE.BufferGeometry[]
  lit: THREE.BufferGeometry[]
  bx: (arr: THREE.BufferGeometry[], x: number, y: number, z: number, sx: number, sy: number, sz: number) => void
}
