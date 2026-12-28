import * as THREE from 'three'
import { surfaceDetail, type SurfaceLook } from '../../shaders/surface-detail'

/** Предмет у самых глаз: рисунок материала считается в сантиметрах, а не в метрах, как у стен и мебели. */
const CLOSE = 14
const LOOKS = {
  steel: { relief: 'sheet', tile: 1.1, bump: 0.3, blotch: 0.3, streak: 0, dust: 0, cavity: 0.4 },
  polymer: { relief: 'soil', tile: 0.45, bump: 0.22, blotch: 0.16, streak: 0, dust: 0, cavity: 0.16 },
  wood: { relief: 'grain', tile: 1.1, bump: 0.3, blotch: 0.3, streak: 0, dust: 0, cavity: 0.36 },
  cloth: { relief: 'weave', tile: 0.34, bump: 0.75, blotch: 0.3, streak: 0, dust: 0, cavity: 0.35 },
  skin: { relief: 'soil', tile: 0.3, bump: 0.16, blotch: 0.2, streak: 0, dust: 0, cavity: 0.14 },
} satisfies Record<string, SurfaceLook>
export type HeldKind = keyof typeof LOOKS

const ready = new Map<string, THREE.MeshStandardMaterial>()
/** Общая палитра оружия: материалы живут всю игру, смена ствола их не освобождает. */
export function held(kind: HeldKind, color: string, roughness: number, metalness = 0, vertexColors = false) {
  const key = `held:${kind}:${color}:${roughness}:${metalness}:${vertexColors}`
  let material = ready.get(key)
  if (!material) {
    material = surfaceDetail(new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors }), { ...LOOKS[kind], zoom: CLOSE })
    material.name = key
    ready.set(key, material)
  }
  return material
}
