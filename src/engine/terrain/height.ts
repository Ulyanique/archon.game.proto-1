import { mineApronHeight } from '../subsurface/layout'
import { roadbedHeight } from '../roads/earthworks'
import { baseHeightAt } from './base-override'

export function heightAt(x: number, z: number): number {
  return mineApronHeight(x, z, roadbedHeight(x, z, baseHeightAt(x, z)))
}
