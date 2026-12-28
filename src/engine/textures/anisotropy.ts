import * as THREE from 'three'

/** Слоты карт материала, которым помогает анизотропная фильтрация на пологих углах зрения. */
const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
] as const

/**
 * Предел анизотропии для профиля качества: не выше возможностей устройства и не выше 16×.
 * Земля и стены читаются в первую очередь по касательному лучу — именно там 4× из
 * создания текстур даёт «плывущую» детализацию, которую не лечит никакой постпроцесс.
 */
export function qualityAnisotropy(cap: number, maxAniso: number): number {
  const limit = Number.isFinite(maxAniso) && maxAniso > 0 ? Math.floor(maxAniso) : 1
  const want = Number.isFinite(cap) && cap > 0 ? Math.floor(cap) : 1
  return Math.max(1, Math.min(16, want, limit))
}

/**
 * Выставляет анизотропию всем уникальным текстурам сцены. Возвращает число изменённых;
 * повторный вызов с тем же значением ничего не трогает и не перезагружает текстуры
 * в GPU (needsUpdate ставится только реально изменённым).
 */
export function applyAnisotropyToScene(root: THREE.Object3D, anisotropy: number): number {
  const target = Math.max(1, Math.floor(anisotropy) || 1)
  const seen = new Set<THREE.Texture>()
  let changed = 0
  root.traverse((object) => {
    const material = (object as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
    if (!material) return
    for (const m of Array.isArray(material) ? material : [material]) {
      const slots = m as unknown as Record<string, unknown>
      for (const slot of TEXTURE_SLOTS) {
        const tex = slots[slot]
        if (!(tex instanceof THREE.Texture) || seen.has(tex)) continue
        seen.add(tex)
        if (tex.anisotropy !== target) {
          tex.anisotropy = target
          tex.needsUpdate = true
          changed++
        }
      }
    }
  })
  return changed
}
