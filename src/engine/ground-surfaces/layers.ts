import { hash2 } from '../noise'
import { dustProfile } from './dust'
import { gravelProfile } from './gravel'
import { byte, periodic } from './math'
import { packedProfile } from './packed'
export { byte } from './math'
export type GroundLayer = 'dust' | 'packed' | 'gravel'
const profiles = { dust: dustProfile, packed: packedProfile, gravel: gravelProfile }
export function groundLayerPixels(kind: GroundLayer, size = 128) {
  const data = new Uint8Array(size * size * 4)
  const profile = profiles[kind],
    base = profile.base
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const xx = x % (size - 1),
        yy = y % (size - 1),
        u = xx / (size - 1),
        v = yy / (size - 1),
        i = (y * size + x) * 4
      const grain = hash2(xx, yy, 281)
      let value = (periodic(u, v, 5, 491) - 0.5) * 12 + (periodic(u, v, 24, 411) - 0.5) * 8 + (grain - 0.5) * 9
      value = profile.value(u, v, grain, value)
      for (let c = 0; c < 3; c++) data[i + c] = byte(base[c] + value)
      data[i + 3] = 255
    }
  return data
}
