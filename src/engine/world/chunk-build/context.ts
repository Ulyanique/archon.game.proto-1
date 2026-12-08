import type * as THREE from 'three'
import type { Spec } from '../../sites'
import type { Chunk } from '../chunk'
import type { LampKind } from '../lighting'
export interface StaticBuildContext {
  s: Spec
  c: Chunk
  lx: number
  lz: number
  ox: number
  oz: number
  furnMats: Map<string, THREE.Material>
  fireSpots: { x: number; y: number; z: number }[]
  push: (m: string, geo: THREE.BufferGeometry) => void
  lampGeos: Record<LampKind | 'indoorHub', THREE.BufferGeometry[]>
}
