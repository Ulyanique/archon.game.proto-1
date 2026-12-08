import * as THREE from 'three'
import { hash2 } from '../noise'
export const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
export function periodic(u: number, v: number, n: number, seed: number) {
  const x = u * n,
    y = v * n,
    ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy
  const h = (a: number, b: number) => hash2(((a % n) + n) % n, ((b % n) + n) % n, seed)
  const sx = fx * fx * (3 - 2 * fx),
    sy = fy * fy * (3 - 2 * fy)
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(h(ix, iy), h(ix + 1, iy), sx),
    THREE.MathUtils.lerp(h(ix, iy + 1), h(ix + 1, iy + 1), sx),
    sy,
  )
}
