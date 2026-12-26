import * as THREE from 'three'
import { surfaceDetail, type SurfaceLook } from '../../shaders/surface-detail'

/** Фигура в пять раз мельче стены: пятна и нити должны быть размером с пуговицу, а не с окно. */
const LOOKS = {
  cloth: [{ roughness: 0.93, metalness: 0 }, { relief: 'weave', tile: 0.55, bump: 0.7, blotch: 0.45, streak: 0, dust: 0.3, cavity: 0.3, zoom: 5 }],
  flesh: [{ roughness: 0.66, metalness: 0 }, { relief: 'soil', tile: 0.35, bump: 0.18, blotch: 0.16, streak: 0, dust: 0.04, cavity: 0.14, zoom: 7 }],
  hide: [{ roughness: 0.74, metalness: 0 }, { relief: 'clay', tile: 0.5, bump: 0.8, blotch: 0.5, streak: 0, dust: 0.2, cavity: 0.55, zoom: 4 }],
  armour: [{ roughness: 0.46, metalness: 0.55 }, { relief: 'sheet', tile: 1, bump: 0.5, blotch: 0.4, streak: 0.2, dust: 0.3, cavity: 0.3, zoom: 4 }],
} satisfies Record<string, [THREE.MeshStandardMaterialParameters, SurfaceLook]>
/** Ткань в тени не должна проваливаться в чёрное: пыль и выгорание светлее исходной краски. */
const CLOTH_LIFT = new THREE.Color(1.28, 1.26, 1.22)
export type ActorSkin = keyof typeof LOOKS
const ready = new Map<ActorSkin, THREE.MeshStandardMaterial>()

/** Четыре общих материала на всех существ: цвет каждого лежит в вершинах его модели. */
export function actorMaterial(kind: ActorSkin) {
  let material = ready.get(kind)
  if (!material) {
    const [surface, look] = LOOKS[kind]
    material = surfaceDetail(new THREE.MeshStandardMaterial({ ...surface, vertexColors: true, ...(kind === 'cloth' ? { color: CLOTH_LIFT } : {}) }), look)
    material.name = `actor:${kind}`
    ready.set(kind, material)
  }
  return material
}
