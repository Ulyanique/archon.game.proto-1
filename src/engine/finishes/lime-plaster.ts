import { surfacePixels, type FinishProfile } from './kernel'
import { FINISH_SIZE } from './types'
const profile: FinishProfile = {
  base: [186, 184, 166],
  pore: () => 0,
  variation: (broad, fine, grain, pore) => broad * 13 + fine * 9 + grain * 7 - pore,
  height: (fine, grain, pore) => 128 + fine * 55 + grain * 35 - pore * 2,
  roughness: (fine) => 239 + fine * 15,
}
export const limePlasterPixels = (size = FINISH_SIZE) => surfacePixels(profile, size)
