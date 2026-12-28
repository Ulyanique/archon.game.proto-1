import * as THREE from 'three'
import { setupCsmMaterial } from '../shadow-csm'

export const cache = new Map<string, THREE.MeshStandardMaterial>()

export const std = (color: string, o: Partial<{ r: number; m: number; e: string; ei: number }> = {}) => {
  const key = color + (o.r ?? '') + (o.m ?? '') + (o.e ?? '')
  let m = cache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.r ?? 0.8,
      metalness: o.m ?? 0.1,
      emissive: o.e ?? '#000',
      emissiveIntensity: o.ei ?? 1,
    })
    setupCsmMaterial(m)
    cache.set(key, m)
  }
  return m
}

export const BOX = new THREE.BoxGeometry(1, 1, 1)

export const SPH = new THREE.SphereGeometry(1, 14, 10)

export const CYL = new THREE.CylinderGeometry(1, 1, 1, 14)

export const bx = (m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(BOX, m)
  o.scale.set(sx, sy, sz)
  o.position.set(x, y, z)
  o.castShadow = true
  return o
}

export const sp = (m: THREE.Material, r: number, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(SPH, m)
  o.scale.setScalar(r)
  o.position.set(x, y, z)
  o.castShadow = true
  return o
}

export const cy = (m: THREE.Material, r: number, h: number, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(CYL, m)
  o.scale.set(r, h, r)
  o.position.set(x, y, z)
  o.castShadow = true
  return o
}
