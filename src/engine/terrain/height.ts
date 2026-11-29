import { roadbedHeight } from '../roads/earthworks'
import { naturalHeightAt } from './natural'

export function heightAt(x: number, z: number): number {
  return roadbedHeight(x,z,naturalHeightAt(x,z))
}
