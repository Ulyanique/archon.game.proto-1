import * as THREE from 'three'
import { mat } from '../materials'

export let greenBushMat: THREE.MeshStandardMaterial | undefined

export function greenBushMaterial() {
  if (!greenBushMat) {
    greenBushMat = mat('bush').clone() as THREE.MeshStandardMaterial
    greenBushMat.color.set('#73985a')
  }
  return greenBushMat
}
