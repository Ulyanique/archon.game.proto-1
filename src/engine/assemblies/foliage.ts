import { createFoliageTexture } from '../textures/foliage'
import * as THREE from 'three'

export let leaves: THREE.Material | undefined

export function foliage() {
  if (leaves) return leaves
  const map = createFoliageTexture()
  leaves = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.95, color: '#b5bf85' })
  return leaves
}
