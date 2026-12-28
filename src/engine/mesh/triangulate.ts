import { ShapeUtils, Vector2 } from 'three'
import { cross, dot, normalize, type Point } from './poly-mesh'

/** Ортонормированный базис плоскости грани. */
export function planeBasis(normal: Point): [Point, Point] {
  const helper: Point = Math.abs(normal[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
  const u = normalize(cross(helper, normal))
  return [u, cross(normal, u)]
}

/** Триангуляция произвольного плоского контура; индексы указывают на вершины контура. */
export function triangulateLoop(points: Point[], normal: Point): number[][] {
  if (points.length === 3) return [[0, 1, 2]]
  const [u, w] = planeBasis(normal)
  const flat = points.map((point) => new Vector2(dot(point, u), dot(point, w)))
  if (points.length === 4) {
    // Выпуклый четырёхугольник режем по короткой диагонали: меньше искажается затенение.
    const turn = (a: number, b: number, c: number) => (flat[b].x - flat[a].x) * (flat[c].y - flat[b].y) - (flat[b].y - flat[a].y) * (flat[c].x - flat[b].x)
    if (turn(0, 1, 2) > 0 && turn(1, 2, 3) > 0 && turn(2, 3, 0) > 0 && turn(3, 0, 1) > 0) {
      return flat[0].distanceToSquared(flat[2]) <= flat[1].distanceToSquared(flat[3]) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]
    }
  }
  const triangles = ShapeUtils.triangulateShape(flat, [])
  return triangles.length ? triangles : Array.from({ length: points.length - 2 }, (_, i) => [0, i + 1, i + 2])
}

export function triangulateWithHole(outer: [number, number][], hole: [number, number][]): number[][] {
  return ShapeUtils.triangulateShape(outer.map(([x, y]) => new Vector2(x, y)), [hole.map(([x, y]) => new Vector2(x, y))])
}
