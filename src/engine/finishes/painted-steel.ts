import { surfacePixels, type FinishProfile } from './kernel'
import { FINISH_SIZE } from './types'
const profile: FinishProfile = {
  base: [242, 242, 237],
  pore: () => 0,
  variation: (broad, fine) => broad * 3 + fine * 2,
  height: (fine) => 128 + fine * 5,
  roughness: (fine) => 187 + fine * 22,
}
export const paintedSteelPixels = (size = FINISH_SIZE) => surfacePixels(profile, size)
