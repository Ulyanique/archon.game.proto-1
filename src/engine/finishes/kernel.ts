import * as THREE from 'three'
import { hash2 } from '../noise'
import { FINISH_SIZE, type FinishPixels } from './types'
export interface FinishProfile {
  base: number[]
  pore: (grain: number) => number
  variation: (broad: number, fine: number, grain: number, pore: number) => number
  height: (fine: number, grain: number, pore: number) => number
  roughness: (fine: number) => number
}
export const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
export function periodic(u: number, v: number, n: number, seed: number) {
  const x = u * n,
    y = v * n,
    ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy
  const wrap = (i: number) => ((i % n) + n) % n
  const h = (a: number, b: number) => hash2(wrap(a), wrap(b), seed)
  const sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy)
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(h(ix, iy), h(ix + 1, iy), sx),
    THREE.MathUtils.lerp(h(ix, iy + 1), h(ix + 1, iy + 1), sx),
    sy,
  )
}
export function surfacePixels(profile: FinishProfile, size = FINISH_SIZE): FinishPixels {
  const color = new Uint8Array(size * size * 4),
    roughness = new Uint8Array(color.length),
    height = new Uint8Array(color.length)
  const base = profile.base
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1),
        v = y / (size - 1),
        i = (y * size + x) * 4
      const broad = periodic(u, v, 4, 101) - 0.5,
        fine = periodic(u, v, 32, 208) - 0.5,
        grain = periodic(u, v, 64, 77) - 0.5
      const pore = profile.pore(grain)
      const variation = profile.variation(broad, fine, grain, pore)
      const h = profile.height(fine, grain, pore)
      const rough = profile.roughness(fine)
      for (let c = 0; c < 3; c++) {
        color[i + c] = clamp(base[c] + variation)
        roughness[i + c] = clamp(rough)
        height[i + c] = clamp(h)
      }
      color[i + 3] = roughness[i + 3] = height[i + 3] = 255
    }
  return { size, color, roughness, height }
}
