import { surfacePixels, type FinishProfile } from './kernel'
import { FINISH_SIZE } from './types'
const profile: FinishProfile = {
  base: [132, 137, 131],
  pore: (grain) => Math.max(0, grain - 0.22) * 70,
  variation: (broad, fine, grain, pore) => broad * 13 + fine * 9 + grain * 7 - pore,
  height: (fine, grain, pore) => 128 + fine * 55 + grain * 35 - pore * 2,
  roughness: (fine) => 224 + fine * 20,
}
export const castConcretePixels = (size = FINISH_SIZE) => surfacePixels(profile, size)
