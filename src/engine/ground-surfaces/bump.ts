import { hash2 } from '../noise'
import { byte } from './math'
export function groundBumpPixels() {
  const height = new Uint8Array(128 * 128 * 4)
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4,
        h = byte(128 + (hash2(x % 127, y % 127, 611) - 0.5) * 42)
      height[i] = height[i + 1] = height[i + 2] = h
      height[i + 3] = 255
    }

  return height
}
