import { MINE, PROFILE } from './layout'

type Vertex = number[]
type Plane = (vertex: Vertex) => number
export type MineTerrainCut = { vertices: Float32Array; indices: Uint32Array; colors: Float32Array; uv: Float32Array }

// The first 60 m are the identical constant-section prism used by the cave mesh.
// Subtract it exactly: centroid masks would leave 2 m teeth and invisible barriers.
const planes: Plane[] = [(vertex) => MINE.z - vertex[2], (vertex) => vertex[2] - (MINE.z - 60)]
for (let i = 0; i < PROFILE.length; i++) {
  const a = PROFILE[i],
    b = PROFILE[(i + 1) % PROFILE.length],
    ax = a[0] * 6,
    ay = a[1] * 9,
    dx = b[0] * 6 - ax,
    dy = b[1] * 9 - ay,
    floorAllowance = i === 0 ? 0.002 : 0
  planes.push(
    (vertex) => dx * (vertex[1] - MINE.floor - (vertex[2] - MINE.z) * 0.03 - ay + floorAllowance) - dy * (vertex[0] - MINE.x - ax),
  )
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
        point = a.map((value, k) => value + (b[k] - value) * t)
      inside.push(point)
      outside.push(point)
    }
  }
  return [inside, outside]
}

/** Create an incremental terrain subtraction task. Each process call handles no more
 * than `triangleBudget` source triangles, allowing the world streamer to yield between
 * collision-safe generation batches instead of cutting an entire mine chunk at once.
 */
export function createMineTerrainCut(vertices: Float32Array, indices: Uint32Array, colors: Float32Array, uv: Float32Array) {
  const minX = vertices[0],
    minZ = vertices[2]
  if (minX > MINE.x + 6 || minX + 64 < MINE.x - 6 || minZ > MINE.z || minZ + 64 < MINE.z - 60) return null

  const out: number[] = [],
    outColors: number[] = [],
    outUv: number[] = [],
    triangleCount = Math.floor(indices.length / 3)
  let nextTriangle = 0,
    result: MineTerrainCut | null = null

  const read = (index: number): Vertex => [
    ...vertices.subarray(index * 3, index * 3 + 3),
    ...colors.subarray(index * 3, index * 3 + 3),
    ...uv.subarray(index * 2, index * 2 + 2),
  ]
  const emit = (poly: Vertex[]) => {
    for (let i = 1; i < poly.length - 1; i++) {
      const a = poly[0],
        b = poly[i],
        c = poly[i + 1]
      if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) < 1e-9) continue
      for (const point of [a, b, c]) {
        out.push(...point.slice(0, 3))
        outColors.push(...point.slice(3, 6))
        outUv.push(...point.slice(6, 8))
      }
    }
  }
  const finish = () => {
    result = {
      vertices: new Float32Array(out),
      colors: new Float32Array(outColors),
      uv: new Float32Array(outUv),
      indices: Uint32Array.from({ length: out.length / 3 }, (_, index) => index),
    }
  }

  return {
    process(triangleBudget: number) {
      if (result) return true
      const end = Math.min(triangleCount, nextTriangle + Math.max(1, Math.floor(triangleBudget)))
      for (; nextTriangle < end; nextTriangle++) {
        const start = nextTriangle * 3
        let poly = [read(indices[start]), read(indices[start + 1]), read(indices[start + 2])]
        // A rejected plane means the original triangle is wholly outside the cut.
        if (planes.some((plane) => poly.every((vertex) => plane(vertex) < 0))) {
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
      if (nextTriangle === triangleCount) finish()
      return result !== null
    },
    get done() {
      return result !== null
    },
    get progress() {
      return { completed: nextTriangle, total: triangleCount }
    },
    get result(): MineTerrainCut | null {
      return result
    },
  }
}

/** Synchronous compatibility facade for explicit tests/tools and startup builders. */
export function cutMineTerrain(vertices: Float32Array, indices: Uint32Array, colors: Float32Array, uv: Float32Array) {
  const task = createMineTerrainCut(vertices, indices, colors, uv)
  if (!task) return null
  while (!task.process(4096)) {}
  return task.result
}
