import { createLabelTexture } from '../textures/label'
import * as THREE from 'three'

export const labelMaterials = new Map<string, THREE.Material>()

export function label(text: string) {
  let m = labelMaterials.get(text)
  if (m) return m
  const map = createLabelTexture(text)
  m = new THREE.MeshStandardMaterial({ map, roughness: 0.75 })
  labelMaterials.set(text, m)
  return m
}
