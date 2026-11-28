import * as THREE from 'three'
import { WEAR_SIZE, wearPixels, type WearKind } from './pixels'

export const masks = new Map<string, THREE.MeshStandardMaterial>()

export function wearMaterial(kind: WearKind, variant = 0) {
  variant = Math.abs(Math.floor(variant)) % 4
  const key = kind + ':' + variant
  let m = masks.get(key)
  if (m) return m
  const t = new THREE.DataTexture(wearPixels(kind, variant), WEAR_SIZE, WEAR_SIZE, THREE.RGBAFormat)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  m = new THREE.MeshStandardMaterial({
    map: t,
    transparent: true,
    depthWrite: false,
    roughness: kind === 'shoe' ? 0.72 : 1,
    metalness: kind === 'paintChip' ? 0.35 : 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  m.name = 'wear:' + key
  m.userData.surfaceOverlay = true
  masks.set(key, m)
  return m
}
