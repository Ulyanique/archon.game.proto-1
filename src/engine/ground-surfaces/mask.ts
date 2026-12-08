import { hubGroundWeights } from '../hub-ground-layout'
import { byte } from './layers'

export function groundMaskPixels(size = 256) {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const weights = hubGroundWeights((x / (size - 1)) * 128 - 64, (y / (size - 1)) * 128 - 64)
      for (let c = 0; c < 4; c++) data[(y * size + x) * 4 + c] = byte(weights[c] * 255)
    }
  return data
}
