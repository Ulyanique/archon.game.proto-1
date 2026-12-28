import { waterShape } from '../geography/region'
import { heightAt } from '../terrain/height'
import { sceneWater, waveOffset } from './state'

/** One source for swimming, maps, navigation and surface geometry. No water colliders. */
export function waterAt(x: number, z: number) {
  const authored = sceneWater()
  if (authored === null) return null
  if (authored) {
    const bottom = authored.bottom(x, z), depth = bottom === null ? 0 : authored.level - bottom
    return bottom !== null && depth > 0.015 ? { level: authored.level, coverage: 1, kind: 'sea' as const, flowX: 0, flowZ: 0, bottom, depth } : null
  }
  const w = waterShape(x, z)
  if (!w || w.coverage <= 0) return null
  const bottom = heightAt(x, z),
    depth = w.level - bottom
  return depth > 0.015 ? { ...w, bottom, depth } : null
}

/** Та же колонна воды, но с волной: плавание, лодка и камера видят поверхность такой, какой её рисует шейдер. */
export function waterSurfaceAt(x: number, z: number) {
  const w = waterAt(x, z)
  if (!w) return null
  const wave = waveOffset(x, z)
  // На мелководье волна не опускается ниже дна.
  const level = Math.max(w.bottom + 0.02, w.level + wave)
  return { ...w, level, depth: level - w.bottom }
}
