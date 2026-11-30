import type { MineMesh } from '../subsurface/geometry'
import type { RoadGeometry } from '../roads/geometry'
import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { chunkSpecs, type Spec } from '../sites'
import { type LampInfo } from './lighting'

export class Chunk {
  key: string
  group = new THREE.Group()
  specs: Spec[]
  lamps: LampInfo[] = []
  fires?: { g: THREE.Group; inner: THREE.Mesh; outer: THREE.Mesh; sparks: THREE.Points; t: number }[]
  cols: Collider[] = []
  roadGeometry: RoadGeometry[] = []
  mineGeometry: MineMesh[] = []
  phys = false
  rendered = false
  terrainColors: Float32Array | null = null
  terrainUv: Float32Array | null = null
  active: any[] = []
  geos: THREE.BufferGeometry[] = []
  verts: Float32Array | null = null
  idx: Uint32Array | null = null
  constructor(
    public cx: number,
    public cz: number,
  ) {
    this.key = cx + ',' + cz
    this.specs = chunkSpecs(cx, cz)
  }
}
