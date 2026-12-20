import * as THREE from 'three'
import { hash2 } from '../noise'
export const gravelProfile = {
  base: [105, 103, 91],
  value: (u: number, v: number, grain: number) => {
    let value = 0
    // Ячейки Вороного с разнесёнными центрами, не шахматные квадраты шума.
    const n = 20,
      gx = u * n,
      gz = v * n,
      ix = Math.floor(gx),
      iz = Math.floor(gz)
    let nearest = 10,
      stone = 0
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const a = ix + dx,
          b = iz + dz,
          wx = ((a % n) + n) % n,
          wz = ((b % n) + n) % n
        const d = Math.hypot((gx - a - 0.15 - hash2(wx, wz, 231) * 0.7) * 1.08, gz - b - 0.15 - hash2(wx, wz, 437) * 0.7)
        if (d < nearest) {
          nearest = d
          stone = hash2(wx, wz, 813)
        }
      }
    const coverage = 1 - THREE.MathUtils.smoothstep(nearest, 0.12 + stone * 0.22, 0.21 + stone * 0.22)
    value = THREE.MathUtils.lerp(-7 + (grain - 0.5) * 9, (stone - 0.5) * 24 + (grain - 0.5) * 10, coverage)

    return value
  },
}
