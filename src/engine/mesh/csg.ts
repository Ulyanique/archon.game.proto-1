import { cross, dot, lerp, normalize, slotOf, sub, weld, type Point, type PolyMesh } from './poly-mesh'

/** Булевы операции через BSP-дерево. Рассчитаны на замкнутые авторские сетки, не на сканы. */
interface Plane { n: Point; w: number }
interface Polygon { points: Point[]; plane: Plane; slot: number }
const EPS = 1e-5

const planeOf = (points: Point[]): Plane | null => {
  for (let i = 1; i + 1 < points.length; i++) {
    const normal = cross(sub(points[i], points[0]), sub(points[i + 1], points[0]))
    if (Math.hypot(...normal) > 1e-10) { const n = normalize(normal); return { n, w: dot(n, points[0]) } }
  }
  return null
}
const flipPolygon = (polygon: Polygon): Polygon => ({
  points: [...polygon.points].reverse(), slot: polygon.slot,
  plane: { n: [-polygon.plane.n[0], -polygon.plane.n[1], -polygon.plane.n[2]], w: -polygon.plane.w },
})

function split(plane: Plane, polygon: Polygon, sameFront: Polygon[], sameBack: Polygon[], front: Polygon[], back: Polygon[]) {
  const sides = polygon.points.map((point) => { const d = dot(plane.n, point) - plane.w; return d < -EPS ? 2 : d > EPS ? 1 : 0 })
  const type = sides.reduce<number>((mask, side) => mask | side, 0)
  if (type === 0) return void (dot(plane.n, polygon.plane.n) > 0 ? sameFront : sameBack).push(polygon)
  if (type === 1) return void front.push(polygon)
  if (type === 2) return void back.push(polygon)
  const f: Point[] = [], b: Point[] = []
  polygon.points.forEach((point, i) => {
    const j = (i + 1) % polygon.points.length
    if (sides[i] !== 2) f.push(point)
    if (sides[i] !== 1) b.push(point)
    if ((sides[i] | sides[j]) === 3) {
      const next = polygon.points[j]
      const cut = lerp(point, next, (plane.w - dot(plane.n, point)) / dot(plane.n, sub(next, point)))
      f.push(cut)
      b.push(cut)
    }
  })
  if (f.length >= 3) front.push({ ...polygon, points: f })
  if (b.length >= 3) back.push({ ...polygon, points: b })
}

class Node {
  plane: Plane | null = null
  front: Node | null = null
  back: Node | null = null
  polygons: Polygon[] = []
  constructor(polygons: Polygon[] = []) { if (polygons.length) this.build(polygons) }
  invert() {
    const stack: Node[] = [this]
    while (stack.length) {
      const node = stack.pop()!
      node.polygons = node.polygons.map(flipPolygon)
      if (node.plane) node.plane = { n: [-node.plane.n[0], -node.plane.n[1], -node.plane.n[2]], w: -node.plane.w }
      ;[node.front, node.back] = [node.back, node.front]
      if (node.front) stack.push(node.front)
      if (node.back) stack.push(node.back)
    }
  }
  clip(polygons: Polygon[]): Polygon[] {
    if (!this.plane) return polygons
    let front: Polygon[] = [], back: Polygon[] = []
    for (const polygon of polygons) split(this.plane, polygon, front, back, front, back)
    if (this.front) front = this.front.clip(front)
    back = this.back ? this.back.clip(back) : []
    return front.concat(back)
  }
  clipTo(other: Node) {
    this.polygons = other.clip(this.polygons)
    this.front?.clipTo(other)
    this.back?.clipTo(other)
  }
  all(): Polygon[] { return this.polygons.concat(this.front?.all() ?? [], this.back?.all() ?? []) }
  build(polygons: Polygon[]) {
    if (!polygons.length) return
    this.plane ??= polygons[polygons.length >> 1].plane
    const front: Polygon[] = [], back: Polygon[] = []
    for (const polygon of polygons) split(this.plane, polygon, this.polygons, this.polygons, front, back)
    if (front.length) (this.front ??= new Node()).build(front)
    if (back.length) (this.back ??= new Node()).build(back)
  }
}

const isConvex = (points: Point[], normal: Point) => points.every((point, i) => {
  const next = points[(i + 1) % points.length], after = points[(i + 2) % points.length]
  return dot(cross(sub(next, point), sub(after, next)), normal) >= -1e-9
})

function toPolygons(mesh: PolyMesh, triangulateLoop: (points: Point[], normal: Point) => number[][]): Polygon[] {
  return mesh.f.flatMap((loop, face): Polygon[] => {
    const points = loop.map((index) => mesh.v[index])
    const plane = planeOf(points)
    if (!plane) return []
    const flat = points.every((point) => Math.abs(dot(plane.n, point) - plane.w) < 1e-4)
    if (flat && isConvex(points, plane.n)) return [{ points, plane, slot: slotOf(mesh, face) }]
    return triangulateLoop(points, plane.n).flatMap((triangle): Polygon[] => {
      const corners = triangle.map((index) => points[index])
      const own = planeOf(corners)
      return own ? [{ points: corners, plane: own, slot: slotOf(mesh, face) }] : []
    })
  })
}

export type BooleanMode = 'subtract' | 'union' | 'intersect'
export const MAX_BOOLEAN_FACES = 4000

export function booleanMesh(a: PolyMesh, b: PolyMesh, mode: BooleanMode, triangulateLoop: (points: Point[], normal: Point) => number[][]): PolyMesh {
  if (a.f.length + b.f.length > MAX_BOOLEAN_FACES) throw new Error(`Булева операция ограничена ${MAX_BOOLEAN_FACES} гранями`)
  const one = new Node(toPolygons(a, triangulateLoop))
  const two = new Node(toPolygons(b, triangulateLoop))
  if (mode !== 'union') one.invert()
  if (mode === 'intersect') {
    two.clipTo(one); two.invert(); one.clipTo(two); two.clipTo(one)
    one.build(two.all()); one.invert()
  } else {
    one.clipTo(two); two.clipTo(one)
    two.invert(); two.clipTo(one); two.invert()
    one.build(two.all())
    if (mode === 'subtract') one.invert()
  }
  const v: Point[] = [], f: number[][] = [], m: number[] = []
  for (const polygon of one.all()) {
    f.push(polygon.points.map((point) => { v.push([...point]); return v.length - 1 }))
    m.push(polygon.slot)
  }
  return weld({ v, f, ...(m.some(Boolean) ? { m } : {}), ...(a.smooth ? { smooth: a.smooth } : {}) }, 1e-4)
}
