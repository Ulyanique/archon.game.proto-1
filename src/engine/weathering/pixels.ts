export * from './types'
import { hash2 } from '../noise'
import { dustMask } from './masks/dust'
import { paintChipMask } from './masks/paintChip'
import { rainMask } from './masks/rain'
import { repairMask } from './masks/repair'
import { rustMask } from './masks/rust'
import { shoeMask } from './masks/shoe'
import { splashMask } from './masks/splash'
import { smooth } from './math'
import { WEAR_SIZE, type WearKind } from './types'
const profiles = {
  rain: rainMask,
  rust: rustMask,
  splash: splashMask,
  repair: repairMask,
  paintChip: paintChipMask,
  shoe: shoeMask,
  dust: dustMask,
}
export function wearPixels(kind: WearKind, variant = 0, size = WEAR_SIZE) {
  variant = Math.abs(Math.floor(variant)) % 4
  const data = new Uint8Array(size * size * 4)
  const profile = profiles[kind]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1),
        v = y / (size - 1),
        grain = hash2(x, y, 31 + variant),
        coarse = hash2(x >> 3, y >> 3, 86 + variant)
      const edge = smooth(0, 0.06, u) * (1 - smooth(0.94, 1, u)) * smooth(0, 0.035, v) * (1 - smooth(0.97, 1, v))
      const a = profile.alpha({ u, v, grain, coarse, variant })
      const i = (y * size + x) * 4
      for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round(profile.color[c] + (grain - 0.5) * 12)))
      data[i + 3] = Math.min(255, Math.round(a * edge * 255))
    }
  return data
}
