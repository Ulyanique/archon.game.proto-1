import { joinRoadSegments } from './joins'
import { alignment } from './alignment'
import { MinHeap } from './heap'
import { ROAD_WIDTH, type RoadPlanOptions, type RoadPoint, type RoadRoute, type RoadKind } from './types'

/** Bounded deterministic A*: minimum sampled construction/travel cost, NOT a global civil-engineering optimum. */
export function planRoad(
  id: string,
  start: { x: number; z: number },
  end: { x: number; z: number },
  options: RoadPlanOptions,
): RoadRoute {
  const cell = options.cell ?? 16,
    margin = options.margin ?? 160
  const x0 = Math.floor((Math.min(start.x, end.x) - margin) / cell) * cell
  const z0 = Math.floor((Math.min(start.z, end.z) - margin) / cell) * cell
  const w = Math.ceil((Math.max(start.x, end.x) + margin - x0) / cell) + 1
  const h = Math.ceil((Math.max(start.z, end.z) + margin - z0) / cell) + 1
  const heights = new Map<string, number>()
  const height = (x: number, z: number) => {
    const k = x + ',' + z
    let v = heights.get(k)
    if (v === undefined) {
      v = options.height(x, z)
      heights.set(k, v)
    }
    return v
  }
  const opt = { ...options, height }
  const index = (p: { x: number; z: number }) => Math.round((p.z - z0) / cell) * w + Math.round((p.x - x0) / cell)
  const si = index(start),
    ei = index(end)
  const point = (i: number): RoadPoint => {
    const p = i === si ? start : i === ei ? end : { x: x0 + (i % w) * cell, z: z0 + Math.floor(i / w) * cell }
    return { ...p, y: height(p.x, p.z) }
  }
  const dist = new Float64Array(w * h).fill(Infinity),
    closed = new Uint8Array(w * h)
  const parent = new Int32Array(w * h).fill(-1),
    kinds: RoadKind[] = new Array(w * h)
  const queue = new MinHeap<number>()
  dist[si] = 0
  queue.push(si, 0)
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ]
  let expanded = 0,
    found = false
  while (queue.size && expanded < (options.maxExpanded ?? 24000)) {
    const i = queue.pop()
    if (closed[i]) continue
    if (i === ei) {
      found = true
      break
    }
    closed[i] = 1
    expanded++
    const a = point(i),
      ix = i % w,
      iz = Math.floor(i / w)
    for (const [dx, dz] of dirs)
      for (const stride of [1, 3, 5, 8]) {
        const nx = ix + dx * stride,
          nz = iz + dz * stride
        if (nx < 0 || nx >= w || nz < 0 || nz >= h) continue
        const j = nz * w + nx
        if (closed[j]) continue
        const b = point(j),
          edge = alignment(a, b, opt, stride > 1)
        if (!edge || (stride > 1 && edge.kind === 'surface')) continue
        const cost = dist[i] + edge.cost
        if (cost >= dist[j]) continue
        dist[j] = cost
        parent[j] = i
        kinds[j] = edge.kind
        queue.push(j, cost + Math.hypot(b.x - end.x, b.z - end.z))
      }
  }
  if (!found) throw new Error(`Не найден допустимый дорожный маршрут ${id}; ${expanded} узлов`)
  const chain: number[] = []
  for (let i = ei; i !== si; i = parent[i]) {
    if (i < 0) throw Error('Разорван маршрут')
    chain.push(i)
  }
  chain.reverse()
  const raw: { a: RoadPoint; b: RoadPoint; kind: RoadKind }[] = []
  let prev = si
  for (const i of chain) {
    raw.push({ a: point(prev), b: point(i), kind: kinds[i] })
    prev = i
  }
  // Round surface corners with a quadratic fillet; reject if grade/earthworks/obstacles no longer fit.
  const rounded: typeof raw = []
  for (let i = 0; i < raw.length; i++) {
    const edge = raw[i],
      next = raw[i + 1]
    let a = rounded.at(-1)?.b ?? edge.a
    if (next && edge.kind === 'surface' && next.kind === 'surface') {
      const mix = (p: RoadPoint, q: RoadPoint, t: number): RoadPoint => ({
        x: p.x + (q.x - p.x) * t,
        y: p.y + (q.y - p.y) * t,
        z: p.z + (q.z - p.z) * t,
      })
      const u = mix(edge.a, edge.b, 0.72),
        v = mix(next.a, next.b, 0.28),
        points = [a, u]
      for (let k = 1; k <= 8; k++) {
        const t = k / 8
        points.push(mix(mix(u, edge.b, t), mix(edge.b, v, t), t))
      }
      if (points.slice(1).every((p, k) => alignment(points[k], p, opt, false))) {
        for (let k = 1; k < points.length; k++) rounded.push({ a: points[k - 1], b: points[k], kind: 'surface' })
        continue
      }
    }
    rounded.push({ a, b: edge.b, kind: edge.kind })
  }
  let chainage = 0
  const segments = rounded.map((s, i) => {
    const length = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z)
    const segment = { ...s, id: `${id}:${i}`, width: ROAD_WIDTH, length, chainage }
    chainage += length
    return segment
  })
  return { id, segments: joinRoadSegments(segments), cost: dist[ei], expanded }
}
