import * as THREE from 'three'
import { setupCsmMaterial } from '../shadow-csm'
import { surfaceDetail } from '../shaders/surface-detail'
import { CARPET, carpetPixels, type CarpetPalette } from '../textures/carpet'
import { parquetPixels } from '../textures/parquet'
import { texture } from '../finishes/material'

export type HomeMatId = 'parquet' | 'lockerPaint' | 'curtain' | 'carpetRed' | 'carpetGreen' | 'carpetGrey'

const CARPETS: Record<'carpetRed' | 'carpetGreen' | 'carpetGrey', CarpetPalette> = {
  carpetRed: { field: [118, 46, 38], figure: [178, 146, 100], border: [48, 50, 60], line: [196, 176, 136] },
  carpetGreen: { field: [70, 86, 68], figure: [172, 160, 122], border: [92, 58, 44], line: [190, 178, 142] },
  carpetGrey: { field: [70, 66, 62], figure: [104, 98, 90], border: [46, 44, 44], line: [118, 110, 98] },
}
function carpet(palette: CarpetPalette) {
  const map = new THREE.DataTexture(carpetPixels(palette), CARPET.width, CARPET.height, THREE.RGBAFormat)
  map.colorSpace = THREE.SRGBColorSpace
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 8
  map.needsUpdate = true
  return surfaceDetail(new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 }), { relief: 'weave', tile: 0.32, bump: 0.9, blotch: 0.3, streak: 0, dust: 0.12 })
}
function parquet() {
  const { size, color, surface } = parquetPixels(), map = texture(color, size, true), relief = texture(surface, size, false)
  map.anisotropy = relief.anisotropy = 8
  // Каналы карты разные: высоту берёт bumpMap из красного, шероховатость — из зелёного.
  return new THREE.MeshStandardMaterial({ map, bumpMap: relief, bumpScale: 0.004, roughnessMap: relief, roughness: 1, metalness: 0 })
}
const RECIPES: Record<HomeMatId, () => THREE.MeshStandardMaterial> = {
  parquet,
  lockerPaint: () => surfaceDetail(new THREE.MeshStandardMaterial({ color: '#66786a', roughness: 0.52, metalness: 0.12 }), { relief: 'sheet', tile: 1.3, bump: 0.75, blotch: 0.16, streak: 0.22, dust: 0.22, cavity: 0.1 }),
  curtain: () => surfaceDetail(new THREE.MeshStandardMaterial({ color: '#8d8468', roughness: 1, side: THREE.DoubleSide }), { relief: 'weave', tile: 0.3, bump: 0.45, blotch: 0.16, streak: 0.12, dust: 0 }),
  carpetRed: () => carpet(CARPETS.carpetRed),
  carpetGreen: () => carpet(CARPETS.carpetGreen),
  carpetGrey: () => carpet(CARPETS.carpetGrey),
}
const ready = new Map<string, THREE.MeshStandardMaterial>()

/** Отделка жилья. Каждый материал собирается при первом обращении: карты нужны только там, где есть квартира. */
export function homeMaterial(id: string): THREE.MeshStandardMaterial | undefined {
  const made = ready.get(id)
  if (made) return made
  if (!Object.hasOwn(RECIPES, id)) return undefined
  const material = RECIPES[id as HomeMatId]()
  material.name = id
  // Рецепты с surfaceDetail уже подключены там; паркет идёт мимо — подключаем здесь все.
  setupCsmMaterial(material)
  ready.set(id, material)
  return material
}
