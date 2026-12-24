import type * as THREE from 'three'
import { foliageMaterial } from '../materials/foliage'

export let greenBushMat: THREE.MeshStandardMaterial | undefined

export function greenBushMaterial() {
  if (!greenBushMat) {
    greenBushMat = foliageMaterial('#73985a')
  }
  return greenBushMat
}
