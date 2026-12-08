import { heightAt } from '../terrain/height'

/** Clip exposed cave triangles BELOW the same 2 m triangulated heightfield as buildTerrain.
 * Thus the hillside itself forms the entrance rim; no paper-thin arch floating above it.
 * Only used for the first 60 m, never for the deep workings. */
export function clipRockToGround(triangle: number[][]): number[][][] {
  const clip = (poly: number[][], f: (v: number[]) => number) => {
    const out: number[][] = []
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        fa = f(a),
        fb = f(b)
      if (fa >= -1e-9) out.push(a)
      if (fa >= 0 !== fb >= 0) {
        const t = fa / (fa - fb)
        out.push(a.map((v, k) => v + (b[k] - v) * t))
      }
    }
    return out
  }
  const minX = Math.floor(Math.min(...triangle.map((v) => v[0])) / 2),
    maxX = Math.floor(Math.max(...triangle.map((v) => v[0])) / 2)
  const minZ = Math.floor(Math.min(...triangle.map((v) => v[2])) / 2),
    maxZ = Math.floor(Math.max(...triangle.map((v) => v[2])) / 2)
  const result: number[][][] = []
  for (let iz = minZ; iz <= maxZ; iz++)
    for (let ix = minX; ix <= maxX; ix++) {
      const x = ix * 2,
        z = iz * 2
      const h00 = heightAt(x, z),
        h10 = heightAt(x + 2, z),
        h01 = heightAt(x, z + 2),
        h11 = heightAt(x + 2, z + 2)
      for (let t = 0; t < 2; t++) {
        let poly = triangle
        const planes = [
          (v: number[]) => v[0] - x,
          (v: number[]) => x + 2 - v[0],
          (v: number[]) => v[2] - z,
          (v: number[]) => z + 2 - v[2],
          (v: number[]) => (t === 0 ? 2 - (v[0] - x) - (v[2] - z) : v[0] - x + (v[2] - z) - 2),
          (v: number[]) =>
            (t === 0
              ? h00 + ((h10 - h00) * (v[0] - x)) / 2 + ((h01 - h00) * (v[2] - z)) / 2
              : h11 + ((h01 - h11) * (x + 2 - v[0])) / 2 + ((h10 - h11) * (z + 2 - v[2])) / 2) - v[1],
        ]
        for (const plane of planes) {
          poly = clip(poly, plane)
          if (poly.length < 3) break
        }
        for (let i = 1; i < poly.length - 1; i++) {
          const a = poly[0],
            b = poly[i],
            c = poly[i + 1]
          const u = b.map((v, k) => v - a[k]),
            v = c.map((v, k) => v - a[k])
          if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > 1e-8) result.push([a, b, c])
        }
      }
    }
  return result
}
