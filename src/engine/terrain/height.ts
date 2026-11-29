import { mineApronHeight } from '../subsurface/layout'
import { roadbedHeight } from '../roads/earthworks'
import { naturalHeightAt } from './natural'

export function heightAt(x: number, z: number): number {
  return mineApronHeight(x, z, roadbedHeight(x, z, naturalHeightAt(x, z)))
}
