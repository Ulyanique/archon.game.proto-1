// Детерминированные хэши и градиентный шум — основа бесконечного мира
export function hash2(x: number, z: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  h = Math.imul(h, 2246822519)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}
export function mulberry(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h | 0
}

const GX = new Float32Array(256), GZ = new Float32Array(256)
for (let i = 0; i < 256; i++) { const a = (i / 256) * Math.PI * 2 + hash2(i, 5, 9) * 0.6; GX[i] = Math.cos(a); GZ[i] = Math.sin(a) }
const perm = new Uint8Array(512)
{ const r = mulberry(1337); const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]] } for (let i = 0; i < 512; i++) perm[i] = p[i & 255] }

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** Perlin-подобный шум, диапазон ≈ [-1, 1] */
export function noise2(x: number, z: number): number {
  const xi = Math.floor(x), zi = Math.floor(z)
  const xf = x - xi, zf = z - zi
  const X = xi & 255, Z = zi & 255
  const g00 = perm[perm[X] + Z], g10 = perm[perm[X + 1] + Z], g01 = perm[perm[X] + Z + 1], g11 = perm[perm[X + 1] + Z + 1]
  const n00 = GX[g00] * xf + GZ[g00] * zf
  const n10 = GX[g10] * (xf - 1) + GZ[g10] * zf
  const n01 = GX[g01] * xf + GZ[g01] * (zf - 1)
  const n11 = GX[g11] * (xf - 1) + GZ[g11] * (zf - 1)
  const u = fade(xf), v = fade(zf)
  return (n00 + u * (n10 - n00) + v * (n01 - n00 + u * (n11 - n01 - n10 + n00))) * 1.41
}
export function fbm(x: number, z: number, oct = 4, lac = 2, gain = 0.5): number {
  let a = 1, f = 1, s = 0, n = 0
  for (let i = 0; i < oct; i++) { s += noise2(x * f, z * f) * a; n += a; a *= gain; f *= lac }
  return s / n
}
export function ridged(x: number, z: number, oct = 3): number {
  let a = 1, f = 1, s = 0, n = 0
  for (let i = 0; i < oct; i++) { s += (1 - Math.abs(noise2(x * f, z * f))) * a; n += a; a *= 0.5; f *= 2.1 }
  return s / n
}
export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
