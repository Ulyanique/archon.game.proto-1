import { waterShape } from '../geography/region'
import { heightAt } from '../terrain/height'

/** One source for swimming, maps, navigation and surface geometry. No water colliders. */
export function waterAt(x: number, z: number) {
  const w = waterShape(x, z)
  if (!w || w.coverage <= 0) return null
  const bottom = heightAt(x, z),
    depth = w.level - bottom
  return depth > 0.015 ? { ...w, bottom, depth } : null
}
