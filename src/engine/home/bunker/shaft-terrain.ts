// Проём шахты в рельефе: точная вырезка вертикальной призмы из треугольников чанка.
// Тот же принцип, что у вырезки штольни: треугольник делится по плоскостям, внутренняя часть отбрасывается.
// Результат идёт и в визуальную сетку, и в коллайдер рельефа, поэтому платформа может уходить под землю.
import type { MineTerrainCut } from '../../subsurface/terrain-cut'
import { SHAFT_TERRAIN_HOLE } from './shaft-geometry'

type Vertex = number[]
type Plane = (v: Vertex) => number

function split(poly: Vertex[], plane: Plane): [Vertex[], Vertex[]] {
  const inside: Vertex[] = []
  const outside: Vertex[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const fa = plane(a)
    const fb = plane(b)
    ;(fa >= 0 ? inside : outside).push(a)
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb)
      const point = a.map((value, k) => value + (b[k] - value) * t)
      inside.push(point)
      outside.push(point)
    }
  }
  return [inside, outside]
}

/** Вырезать проём шахты из треугольников чанка. Возвращает null, если чанк проём не задевает. */
export function cutShaftFromTerrain(vertices: Float32Array, indices: Uint32Array, colors: Float32Array, uv: Float32Array): MineTerrainCut | null {
  const h = SHAFT_TERRAIN_HOLE
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (let i = 0; i < vertices.length; i += 3) {
    minX = Math.min(minX, vertices[i])
    maxX = Math.max(maxX, vertices[i])
    minZ = Math.min(minZ, vertices[i + 2])
    maxZ = Math.max(maxZ, vertices[i + 2])
  }
  if (maxX < h.x0 || minX > h.x1 || maxZ < h.z0 || minZ > h.z1) return null

  // Внутренность призмы: все четыре плоскости неотрицательны.
  const planes: Plane[] = [(v) => v[0] - h.x0, (v) => h.x1 - v[0], (v) => v[2] - h.z0, (v) => h.z1 - v[2]]
  const out: number[] = []
  const outColors: number[] = []
  const outUv: number[] = []
  const read = (index: number): Vertex => [
    ...vertices.subarray(index * 3, index * 3 + 3),
    ...colors.subarray(index * 3, index * 3 + 3),
    ...uv.subarray(index * 2, index * 2 + 2),
  ]
  const emit = (poly: Vertex[]) => {
    for (let i = 1; i < poly.length - 1; i++) {
      const a = poly[0]
      const b = poly[i]
      const c = poly[i + 1]
      if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) < 1e-9) continue
      for (const point of [a, b, c]) {
        out.push(...point.slice(0, 3))
        outColors.push(...point.slice(3, 6))
        outUv.push(...point.slice(6, 8))
      }
    }
  }
  for (let t = 0; t < indices.length; t += 3) {
    let poly = [read(indices[t]), read(indices[t + 1]), read(indices[t + 2])]
    // Треугольник целиком снаружи хотя бы одной плоскости — оставляем как есть.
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
  return {
    vertices: new Float32Array(out),
    colors: new Float32Array(outColors),
    uv: new Float32Array(outUv),
    indices: Uint32Array.from({ length: out.length / 3 }, (_, index) => index),
  }
}
