import * as THREE from 'three'
import { setupCsmMaterial } from '../shadow-csm'
import { finishPixels, type Finish } from './pixels'

export function texture(data: Uint8Array, size: number, color: boolean) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

export const sets = new Map<Finish, { map: THREE.DataTexture; roughnessMap: THREE.DataTexture; bumpMap: THREE.DataTexture }>()

export const finishes = new Map<string, THREE.MeshStandardMaterial>()

/** Общие материалы живут столько же, сколько библиотека. Не dispose при выгрузке чанка. */
export function finishMaterial(kind: Finish, tint = '#ffffff') {
  const key = kind + ':' + tint
  let m = finishes.get(key)
  if (m) return m
  let maps = sets.get(kind)
  if (!maps) {
    const p = finishPixels(kind)
    maps = {
      map: texture(p.color, p.size, true),
      roughnessMap: texture(p.roughness, p.size, false),
      bumpMap: texture(p.height, p.size, false),
    }
    sets.set(kind, maps)
  }
  m = new THREE.MeshStandardMaterial({
    ...maps,
    color: tint,
    roughness: 1,
    metalness: kind === 'paintedSteel' ? 0.12 : 0,
    bumpScale: kind === 'paintedSteel' ? 0.0007 : kind === 'limePlaster' ? 0.012 : 0.008,
  })
  m.name = key
  setupCsmMaterial(m)
  finishes.set(key, m)
  return m
}
