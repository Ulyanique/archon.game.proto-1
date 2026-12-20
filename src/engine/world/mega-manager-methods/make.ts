import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry } from '../../noise'
import { type Mega } from '../../terrain'
import type { MegaManager } from '../mega-manager'
import { buildCooling } from '../mega-models/cooling'
import { buildSlab } from '../mega-models/slab'
import { buildSpire } from '../mega-models/spire'
export function MegaManagerMake(this: MegaManager, m: Mega): THREE.Group<THREE.Object3DEventMap> {
  const r = mulberry(m.seed)
  const g = new THREE.Group()
  const sil: THREE.BufferGeometry[] = [],
    lit: THREE.BufferGeometry[] = []
  const bx = (arr: THREE.BufferGeometry[], x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const b = new THREE.BoxGeometry(sx, sy, sz)
    b.translate(x, y, z)
    arr.push(b)
  }
  if (m.type === 'spire') {
    buildSpire({ m, r, sil, lit, bx })
  } else if (m.type === 'slab') {
    buildSlab({ m, r, sil, lit, bx })
  } else {
    buildCooling({ m, r, sil, lit, bx })
  }
  const a = mergeGeometries(sil),
    b = mergeGeometries(lit)
  if (a) g.add(new THREE.Mesh(a, this.silMat))
  if (b) g.add(new THREE.Mesh(b, this.lightMat))
  g.children.forEach((c) => {
    c.frustumCulled = true
  })
  return g
}
