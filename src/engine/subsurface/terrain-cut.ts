import { MINE, PROFILE } from './layout'

type Vertex = number[]
type Plane = (v: Vertex) => number
// The first 60 m are the identical constant-section prism used by the cave mesh.
// Subtract it exactly: centroid masks would leave 2 m teeth and invisible barriers.
const planes: Plane[] = [(v) => MINE.z - v[2], (v) => v[2] - (MINE.z - 60)]
for (let i = 0; i < PROFILE.length; i++) {
  const a = PROFILE[i],
    b = PROFILE[(i + 1) % PROFILE.length]
  const ax = a[0] * 6,
    ay = a[1] * 9,
    dx = b[0] * 6 - ax,
    dy = b[1] * 9 - ay
  // Float32 surface heights can land micrometres below an exactly coplanar threshold.
  // A 2 mm floor allowance removes that duplicate skin instead of leaving z-fighting.
  const floorAllowance = i === 0 ? 0.002 : 0
  planes.push((v) => dx * (v[1] - MINE.floor - (v[2] - MINE.z) * 0.03 - ay + floorAllowance) - dy * (v[0] - MINE.x - ax))
}
function split(poly: Vertex[], plane: Plane): [Vertex[], Vertex[]] {
  const inside: Vertex[] = [],
    outside: Vertex[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      fa = plane(a),
      fb = plane(b)
    ;(fa >= 0 ? inside : outside).push(a)
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb),
        p = a.map((v, k) => v + (b[k] - v) * t)
      inside.push(p)
      outside.push(p)
    }
  }
  return [inside, outside]
}
export function cutMineTerrain(vertices: Float32Array, indices: Uint32Array, colors: Float32Array, uv: Float32Array) {
  const minX = vertices[0],
    minZ = vertices[2]
  if (minX > MINE.x + 6 || minX + 64 < MINE.x - 6 || minZ > MINE.z || minZ + 64 < MINE.z - 60) return null
  const out: number[] = [],
    col: number[] = [],
    tex: number[] = []
  const read = (i: number): Vertex => [
    ...vertices.subarray(i * 3, i * 3 + 3),
    ...colors.subarray(i * 3, i * 3 + 3),
    ...uv.subarray(i * 2, i * 2 + 2),
  ]
  const emit = (poly: Vertex[]) => {
    for (let i = 1; i < poly.length - 1; i++) {
      const a = poly[0],
        b = poly[i],
        c = poly[i + 1]
      if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) < 1e-9) continue
      for (const p of [a, b, c]) {
        out.push(...p.slice(0, 3))
        col.push(...p.slice(3, 6))
        tex.push(...p.slice(6, 8))
      }
    }
  }
  for (let i = 0; i < indices.length; i += 3) {
    let poly = [read(indices[i]), read(indices[i + 1]), read(indices[i + 2])]
    // A rejected plane means the original triangle is wholly outside the cut.
    if (planes.some((p) => poly.every((v) => p(v) < 0))) {
      emit(poly)
      continue
    }
    for (const plane of planes) {
      const [inside, outside] = split(poly, plane)
      emit(outside)
      poly = inside
      if (poly.length < 3) break
    }
  }
  return {
    vertices: new Float32Array(out),
    colors: new Float32Array(col),
    uv: new Float32Array(tex),
    indices: Uint32Array.from({ length: out.length / 3 }, (_, i) => i),
  }
}
