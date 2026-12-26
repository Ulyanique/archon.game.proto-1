import * as THREE from 'three'
import { surfaceDetail, type SurfaceLook } from '../shaders/surface-detail'

const ready = new Map<string, THREE.MeshStandardMaterial>()
/** Одноцветная деталь с фактурой своего материала. Развёртка не нужна: рисунок берётся из размеров детали. */
function finish(key: string, make: () => THREE.MeshStandardMaterialParameters, look: SurfaceLook) {
  let material = ready.get(key)
  if (!material) { material = surfaceDetail(new THREE.MeshStandardMaterial(make()), look); material.name = key; ready.set(key, material) }
  return material
}
export const timber = (color: string, roughness = 0.78) => finish(`timber:${color}:${roughness}`, () => ({ color, roughness, metalness: 0 }), { relief: 'grain', tile: 0.7, bump: 0.7, blotch: 0.25, streak: 0.1, dust: 0.16, cavity: 0.55 })
export const painted = (color: string, roughness = 0.6, metalness = 0.2) => finish(`painted:${color}:${roughness}:${metalness}`, () => ({ color, roughness, metalness }), { relief: 'sheet', tile: 0.9, bump: 0.5, blotch: 0.2, streak: 0.18, dust: 0.2, cavity: 0.12 })
export const fabric = (color: string, tile = 0.26) => finish(`fabric:${color}:${tile}`, () => ({ color, roughness: 1, metalness: 0 }), { relief: 'weave', tile, bump: 0.8, blotch: 0.2, streak: 0.06, dust: 0.1 })
