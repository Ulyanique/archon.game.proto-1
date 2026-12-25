import { mineApronHeight } from '../subsurface/layout'
import { roadbedHeight } from '../roads/earthworks'
import { naturalHeightAt } from './natural'
import { baseHeightOverride } from './base-override'

/** Базовая высота: подмена, если она задана и отвечает числом; иначе natural. */
function baseAt(x: number, z: number): number {
  const fn = baseHeightOverride()
  if (fn) {
    const v = fn(x, z)
    if (v !== null) return v
  }
  return naturalHeightAt(x, z)
}

export function heightAt(x: number, z: number): number {
  return mineApronHeight(x, z, roadbedHeight(x, z, baseAt(x, z)))
}
