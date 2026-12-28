/** Детерминированный трёхмерный градиентный шум: одинаков в редакторе, игре и тестах. */
const hash = (x: number, y: number, z: number, seed: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(seed, 1274126177)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 0
}
const gradient = (h: number, x: number, y: number, z: number) => {
  const k = h & 15
  const u = k < 8 ? x : y
  const v = k < 4 ? y : k === 12 || k === 14 ? x : z
  return (k & 1 ? -u : u) + (k & 2 ? -v : v)
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

export function noise3(x: number, y: number, z: number, seed = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  const xf = x - xi, yf = y - yi, zf = z - zi
  const u = fade(xf), v = fade(yf), w = fade(zf)
  const corner = (dx: number, dy: number, dz: number) => gradient(hash(xi + dx, yi + dy, zi + dz, seed), xf - dx, yf - dy, zf - dz)
  return mix(
    mix(mix(corner(0, 0, 0), corner(1, 0, 0), u), mix(corner(0, 1, 0), corner(1, 1, 0), u), v),
    mix(mix(corner(0, 0, 1), corner(1, 0, 1), u), mix(corner(0, 1, 1), corner(1, 1, 1), u), v),
    w,
  )
}

/** Фрактальная сумма октав; ridged=true даёт острые гребни скал. */
export function fbm3(x: number, y: number, z: number, octaves = 4, seed = 0, ridged = false): number {
  let sum = 0, amplitude = 0.5, total = 0, frequency = 1
  for (let i = 0; i < octaves; i++) {
    const n = noise3(x * frequency, y * frequency, z * frequency, seed + i * 17)
    sum += (ridged ? 1 - Math.abs(n) * 2 : n) * amplitude
    total += amplitude
    amplitude *= 0.5
    frequency *= 2.03
  }
  return sum / total
}
