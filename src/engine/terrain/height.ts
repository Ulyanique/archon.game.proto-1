import { mineApronHeight } from '../subsurface/layout'
import { roadbedHeight } from '../roads/earthworks'
import { baseHeightAt } from './base-override'
import { runwayHeight } from './runway'

export function heightAt(x: number, z: number): number {
  return runwayHeight(x, z, mineApronHeight(x, z, roadbedHeight(x, z, baseHeightAt(x, z))))
}
