/** Редактируемая полигональная сетка: вершины и n-угольные грани с материалными слотами. */
export type Point = [number, number, number]
export interface PolyMesh {
  v: Point[]
  f: number[][]
  /** Материальный слот грани; отсутствие массива означает слот 0 для всех граней. */
  m?: number[]
  /** Угол сглаживания в градусах: 0 — огранённая поверхность. */
  smooth?: number
}

export const MAX_MESH_VERTICES = 60_000
export const MAX_MESH_FACES = 60_000

export const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scale = (a: Point, s: number): Point => [a[0] * s, a[1] * s, a[2] * s]
export const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const length = (a: Point) => Math.hypot(a[0], a[1], a[2])
export const normalize = (a: Point): Point => {
  const size = length(a)
  return size > 1e-12 ? [a[0] / size, a[1] / size, a[2] / size] : [0, 0, 0]
}
export const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const edgeKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`)
export const parseEdge = (key: string): [number, number] => key.split(':').map(Number) as [number, number]

/** Нормаль по Ньюэллу: устойчива для невыпуклых и слегка неплоских граней. Длина = 2 × площадь. */
export function faceAreaVector(mesh: PolyMesh, face: number): Point {
  const loop = mesh.f[face]
  const out: Point = [0, 0, 0]
  for (let i = 0; i < loop.length; i++) {
    const a = mesh.v[loop[i]]
    const b = mesh.v[loop[(i + 1) % loop.length]]
    out[0] += (a[1] - b[1]) * (a[2] + b[2])
    out[1] += (a[2] - b[2]) * (a[0] + b[0])
    out[2] += (a[0] - b[0]) * (a[1] + b[1])
  }
  return out
}
export const faceNormal = (mesh: PolyMesh, face: number) => normalize(faceAreaVector(mesh, face))

export function centroid(mesh: PolyMesh, vertices: Iterable<number>): Point {
  const out: Point = [0, 0, 0]
  let count = 0
  for (const index of vertices) {
    const point = mesh.v[index]
    out[0] += point[0]; out[1] += point[1]; out[2] += point[2]
    count++
  }
  return count ? scale(out, 1 / count) : out
}

/** Ребро → грани, которые его используют. */
export function edgeFaces(mesh: PolyMesh): Map<string, number[]> {
  const edges = new Map<string, number[]>()
  mesh.f.forEach((loop, face) => {
    for (let i = 0; i < loop.length; i++) {
      const key = edgeKey(loop[i], loop[(i + 1) % loop.length])
      const list = edges.get(key)
      if (list) list.push(face)
      else edges.set(key, [face])
    }
  })
  return edges
}

export const slotOf = (mesh: PolyMesh, face: number) => mesh.m?.[face] ?? 0

export function bounds(mesh: PolyMesh): { min: Point; max: Point } {
  const min: Point = [Infinity, Infinity, Infinity]
  const max: Point = [-Infinity, -Infinity, -Infinity]
  for (const point of mesh.v) for (let axis = 0; axis < 3; axis++) {
    min[axis] = Math.min(min[axis], point[axis])
    max[axis] = Math.max(max[axis], point[axis])
  }
  return mesh.v.length ? { min, max } : { min: [0, 0, 0], max: [0, 0, 0] }
}

/** Собирает сетку заново: отбрасывает вырожденные грани и неиспользуемые вершины. */
export function compact(mesh: PolyMesh): PolyMesh {
  const remap = new Map<number, number>()
  const v: Point[] = []
  const f: number[][] = []
  const m: number[] = []
  mesh.f.forEach((loop, face) => {
    const clean = loop.filter((index, i) => index !== loop[(i + 1) % loop.length])
    if (new Set(clean).size < 3) return
    f.push(clean.map((index) => {
      let next = remap.get(index)
      if (next === undefined) { next = v.length; remap.set(index, next); v.push([...mesh.v[index]]) }
      return next
    }))
    m.push(slotOf(mesh, face))
  })
  return { v, f, ...(m.some(Boolean) ? { m } : {}), ...(mesh.smooth ? { smooth: mesh.smooth } : {}) }
}

/** Сваривает совпадающие вершины с допуском. */
export function weld(mesh: PolyMesh, tolerance = 1e-4): PolyMesh {
  const cell = Math.max(tolerance, 1e-7)
  const grid = new Map<string, number[]>()
  const v: Point[] = []
  const remap = mesh.v.map((point) => {
    const base = point.map((value) => Math.round(value / cell))
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      for (const candidate of grid.get(`${base[0] + x},${base[1] + y},${base[2] + z}`) ?? []) {
        if (length(sub(v[candidate], point)) <= tolerance) return candidate
      }
    }
    const index = v.length
    v.push([...point])
    const key = base.join(',')
    const list = grid.get(key)
    if (list) list.push(index)
    else grid.set(key, [index])
    return index
  })
  return compact({ ...mesh, v, f: mesh.f.map((loop) => loop.map((index) => remap[index])) })
}

export function mergeMeshes(meshes: readonly PolyMesh[]): PolyMesh {
  const v: Point[] = []
  const f: number[][] = []
  const m: number[] = []
  let smooth = 0
  for (const mesh of meshes) {
    const offset = v.length
    for (const point of mesh.v) v.push([...point])
    mesh.f.forEach((loop, face) => { f.push(loop.map((index) => index + offset)); m.push(slotOf(mesh, face)) })
    smooth = Math.max(smooth, mesh.smooth ?? 0)
  }
  return { v, f, ...(m.some(Boolean) ? { m } : {}), ...(smooth ? { smooth } : {}) }
}

export function mapVertices(mesh: PolyMesh, transform: (point: Point, index: number) => Point): PolyMesh {
  return { ...mesh, v: mesh.v.map((point, index) => transform(point, index)) }
}

export function flipFaces(mesh: PolyMesh, faces?: ReadonlySet<number>): PolyMesh {
  return { ...mesh, f: mesh.f.map((loop, face) => (!faces || faces.has(face) ? [...loop].reverse() : loop)) }
}

export function isPolyMesh(value: unknown): value is PolyMesh {
  if (!value || typeof value !== 'object') return false
  const mesh = value as Partial<PolyMesh>
  if (!Array.isArray(mesh.v) || !Array.isArray(mesh.f) || mesh.v.length > MAX_MESH_VERTICES || mesh.f.length > MAX_MESH_FACES) return false
  if (!mesh.v.every((point) => Array.isArray(point) && point.length === 3 && point.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 100_000))) return false
  const count = mesh.v.length
  if (!mesh.f.every((loop) => Array.isArray(loop) && loop.length >= 3 && loop.length <= 512 && loop.every((index) => Number.isInteger(index) && index >= 0 && index < count))) return false
  if (mesh.m !== undefined && (!Array.isArray(mesh.m) || mesh.m.length !== mesh.f.length || !mesh.m.every((slot) => Number.isInteger(slot) && slot >= 0 && slot < 32))) return false
  return mesh.smooth === undefined || (typeof mesh.smooth === 'number' && mesh.smooth >= 0 && mesh.smooth <= 180)
}
