import { coastX, REGION_START, SEA_LEVEL, waterShape } from '../geography/region'
import { heightAt } from '../terrain/height'

type V = { x: number; y: number; z: number; wet: number; depth: number }
/** Clip every surface triangle to both coverage and ground. Shared world-space sampling avoids seams. */
export function waterGeometry(ox: number, oz: number, size = 64, step = 4, part: 'all' | 'river' = 'all') {
  if (ox + size < REGION_START) return null
  const riverOnly = part === 'river'
  if (riverOnly && ox > 6440) return null
  // Beyond the maximum coastline + 380 m the entire tile is deep, constant-level water.
  // No shoreline clipping or depth-colour subdivision is needed there.
  if (ox >= 6800) {
    const y = SEA_LEVEL + 0.012
    const positions = new Float32Array([0, y, 0, 0, y, size, size, y, 0, size, y, 0, 0, y, size, size, y, size])
    const colors = new Float32Array(18)
    for (let i = 0; i < 6; i++) colors.set([0.045, 0.13, 0.16], i * 3)
    return { positions, colors }
  }
  const positions: number[] = [],
    colors: number[] = []
  const n = Math.ceil(size / step),
    vertices: V[] = []
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = ox + (i * size) / n,
        z = oz + (j * size) / n,
        w = waterShape(x, z),
        ground = heightAt(x, z)
      vertices.push({
        x,
        y: w?.level ?? 0,
        z,
        wet: w ? Math.min(w.coverage, w.level - ground, riverOnly ? coastX(z) - x : Infinity) : -1e6,
        depth: w ? Math.max(0, w.level - ground) : 0,
      })
    }
  const mix = (a: V, b: V, t: number): V => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    wet: 0,
    depth: a.depth + (b.depth - a.depth) * t,
  })
  function triangle(a: V, b: V, c: V) {
    const poly = [a, b, c],
      out: V[] = []
    for (let i = 0; i < 3; i++) {
      const p = poly[i],
        q = poly[(i + 1) % 3],
        inside = p.wet > 0,
        next = q.wet > 0
      if (inside) out.push(p)
      if (inside !== next) out.push(mix(p, q, p.wet / (p.wet - q.wet)))
    }
    for (let i = 1; i < out.length - 1; i++) {
      const a = out[0],
        b = out[i],
        c = out[i + 1]
      if (Math.abs((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)) < 1e-8) continue
      for (const v of [out[0], out[i], out[i + 1]]) {
        positions.push(v.x - ox, v.y + 0.012, v.z - oz)
        const deep = Math.min(1, v.depth / 12)
        colors.push(0.14 - 0.095 * deep, 0.3 - 0.17 * deep, 0.23 - 0.07 * deep)
      }
    }
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i,
        b = a + 1,
        c = a + n + 1,
        d = c + 1
      triangle(vertices[a], vertices[c], vertices[b])
      triangle(vertices[b], vertices[c], vertices[d])
    }
  if (!positions.length) return null
  return { positions: new Float32Array(positions), colors: new Float32Array(colors) }
}
