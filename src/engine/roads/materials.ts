import * as THREE from 'three'
import { mat } from '../materials'
import { setupCsmMaterial } from '../shadow-csm'
import type { RoadMaterial } from './geometry'
let cached: Record<RoadMaterial, THREE.Material> | undefined
export function roadMaterials() {
  if (cached) return cached
  // One metre repeating aggregate: intrinsic material grain, not arbitrary large dirt patches.
  const size = 128,
    data = new Uint8Array(size * size * 4)
  let seed = 71821
  for (let i = 0; i < size * size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const grain = 110 + ((seed >>> 24) % 55)
    data.set([grain, grain, grain, 255], i * 4)
  }
  const map = new THREE.DataTexture(data, size, size)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.needsUpdate = true
  const roadMats: Record<RoadMaterial, THREE.Material> = {
    asphalt: new THREE.MeshStandardMaterial({ map, color: '#777872', roughness: 0.96, metalness: 0 }),
    shoulder: new THREE.MeshStandardMaterial({ map, color: '#b4a180', roughness: 1 }),
    marking: new THREE.MeshStandardMaterial({
      color: '#c8c4ae',
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    concrete: mat('concrete2'),
    steel: mat('metal'),
  }
  for (const roadMat of [roadMats.asphalt, roadMats.shoulder, roadMats.marking]) setupCsmMaterial(roadMat)
  return (cached = roadMats)
}
