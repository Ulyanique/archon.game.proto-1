import { ROAD_SHOULDER } from './types'
import type { RoadPoint, RoadRoute, RoadSegment } from './types'

export interface JunctionVertex extends RoadPoint {
  opening?: boolean
}
export interface RoadJunction extends RoadPoint {
  degree: number
  reach: number
  arms: { dx: number; dz: number; half: number; endY: number; segment: RoadSegment }[]
  cuts: Map<string, { from: number; to: number }>
  asphalt: JunctionVertex[]
  shoulder: JunctionVertex[]
  paintInner: JunctionVertex[]
  paintOuter: JunctionVertex[]
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
}
const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx
const TAU = Math.PI * 2
// Local low-speed access-road assumption, NOT a certified highway turning template.
// The existing buggy has 1.96 m wheelbase / 0.53 rad steer (rear-axle radius ~3.35 m);
// a 4 m kerb return plus the 3 m half-carriageway leaves room for its low-speed path.
// Dimensional reference and simulation assumptions: vehicles/buggy/config.ts.
const RETURN_RADIUS = 4,
  SHOULDER = ROAD_SHOULDER

/** One boundary follows the actual outgoing approaches, not a disk stamped at a node.
 * Increasing half-width and decreasing the return radius keeps the same kerb centre:
 * the shoulder is a true outward offset, never a strip painted across another arm. */
function contour(j: RoadJunction, inset: number): JunctionVertex[] {
  const out: JunctionVertex[] = []
  const point = (x: number, z: number, y: number, opening = false) => ({ x: j.x + x, y, z: j.z + z, opening })
  for (let i = 0; i < j.arms.length; i++) {
    const a = j.arms[i],
      b = j.arms[(i + 1) % j.arms.length]
    const ah = a.half + inset,
      bh = b.half + inset
    out.push(point(a.dx * j.reach + a.dz * ah, a.dz * j.reach - a.dx * ah, a.endY, true))
    out.push(point(a.dx * j.reach - a.dz * ah, a.dz * j.reach + a.dx * ah, a.endY))
    let angle = Math.atan2(cross(a.dx, a.dz, b.dx, b.dz), a.dx * b.dx + a.dz * b.dz)
    if (angle <= 0) angle += TAU
    if (Math.abs(angle - Math.PI) < 1e-5) continue // Through-road back edge of a T, no spurious bulb.
    // Intersection of the two inside offset edges; tangent fillet around a shared centre.
    const px = -a.dz * ah,
      pz = a.dx * ah,
      qx = b.dz * bh,
      qz = -b.dx * bh
    const t = cross(qx - px, qz - pz, b.dx, b.dz) / cross(a.dx, a.dz, b.dx, b.dz)
    const ix = px + a.dx * t,
      iz = pz + a.dz * t
    if (angle > Math.PI) {
      out.push(point(ix, iz, j.y))
      continue
    }
    const r = RETURN_RADIUS - inset,
      tangent = r / Math.tan(angle / 2)
    const ax = ix + a.dx * tangent,
      az = iz + a.dz * tangent
    const bx = ix + b.dx * tangent,
      bz = iz + b.dz * tangent
    const cx = ax - a.dz * r,
      cz = az + a.dx * r
    // Clockwise kerb arc from A's edge to B's edge; all rings use identical samples.
    const start = Math.atan2(az - cz, ax - cx),
      sweep = angle - Math.PI
    const ay = j.y + (a.endY - j.y) * ((ax * a.dx + az * a.dz) / j.reach)
    const by = j.y + (b.endY - j.y) * ((bx * b.dx + bz * b.dz) / j.reach)
    for (let k = 0; k <= 8; k++) {
      const u = k / 8,
        theta = start + sweep * u
      out.push(point(cx + Math.cos(theta) * r, cz + Math.sin(theta) * r, ay + (by - ay) * u))
    }
  }
  return out
}
/** Pure endpoint topology; the road planner remains responsible for the approaches.
 * Junctions must have locally straight approaches long enough for their corner returns. */
export function buildRoadJunctions(routes: readonly RoadRoute[]): RoadJunction[] {
  const nodes = new Map<string, { p: RoadPoint; ends: { route: RoadRoute; reverse: boolean }[] }>()
  for (const route of routes)
    for (const reverse of [false, true]) {
      const p = reverse ? route.segments.at(-1)!.b : route.segments[0].a,
        key = `${p.x},${p.z}`
      const node = nodes.get(key) ?? { p, ends: [] }
      node.ends.push({ route, reverse })
      nodes.set(key, node)
    }
  const result: RoadJunction[] = []
  for (const { p, ends } of nodes.values()) {
    if (ends.length < 3) continue
    const entries = ends
      .map(({ route, reverse }) => {
        const segments = reverse ? [...route.segments].reverse() : route.segments
        const first = segments[0],
          far = reverse ? first.a : first.b
        return { segments, reverse, dx: (far.x - p.x) / first.length, dz: (far.z - p.z) / first.length, half: first.width / 2 }
      })
      .sort((a, b) => Math.atan2(a.dz, a.dx) - Math.atan2(b.dz, b.dx))
    let reach = 8
    for (let i = 0; i < entries.length; i++) {
      const a = entries[i],
        b = entries[(i + 1) % entries.length]
      let angle = Math.atan2(cross(a.dx, a.dz, b.dx, b.dz), a.dx * b.dx + a.dz * b.dz)
      if (angle <= 0) angle += TAU
      if (angle < 0.35 || angle > TAU - 0.35) throw new Error('Непригодный угол дорожной развилки')
      reach = Math.max(reach, (Math.max(a.half, b.half) + RETURN_RADIUS) / Math.tan(angle / 2) + 1)
    }
    reach = Math.ceil(reach)
    const j: RoadJunction = {
      ...p,
      degree: ends.length,
      reach,
      arms: [],
      cuts: new Map(),
      asphalt: [],
      shoulder: [],
      paintInner: [],
      paintOuter: [],
      bounds: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
    }
    for (const e of entries) {
      let distance = 0,
        endY = p.y,
        found = false
      for (const s of e.segments) {
        const a = e.reverse ? s.b : s.a,
          b = e.reverse ? s.a : s.b
        const dx = (b.x - a.x) / s.length,
          dz = (b.z - a.z) / s.length
        if (s.kind !== 'surface' || dx * e.dx + dz * e.dz < 1 - 1e-8) throw new Error('Кривая/сооружение слишком близко к дорожному узлу')
        const cut = (reach - distance) / s.length
        if (cut >= 1) j.cuts.set(s.id, { from: 1, to: 0 })
        else {
          j.cuts.set(s.id, e.reverse ? { from: 0, to: 1 - cut } : { from: cut, to: 1 })
          endY = a.y + (b.y - a.y) * cut
          found = true
          break
        }
        distance += s.length
      }
      if (!found) throw new Error('Недостаточная длина подхода дорожного узла')
      j.arms.push({ dx: e.dx, dz: e.dz, half: e.half, endY, segment: e.segments[0] })
    }
    j.asphalt = contour(j, 0)
    j.shoulder = contour(j, SHOULDER)
    j.paintInner = contour(j, -0.28)
    j.paintOuter = contour(j, -0.18)
    j.bounds = {
      minX: Math.min(...j.shoulder.map((p) => p.x)),
      maxX: Math.max(...j.shoulder.map((p) => p.x)),
      minZ: Math.min(...j.shoulder.map((p) => p.z)),
      maxZ: Math.max(...j.shoulder.map((p) => p.z)),
    }
    result.push(j)
  }
  return result
}
/** Height of the SAME star-shaped triangulation emitted by the mesh builder. */
export function junctionHeightAt(j: RoadJunction, x: number, z: number, outer = false): number | null {
  const ring = outer ? j.shoulder : j.asphalt
  if (x < j.bounds.minX || x > j.bounds.maxX || z < j.bounds.minZ || z > j.bounds.maxZ) return null
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    const ax = a.x - j.x,
      az = a.z - j.z,
      bx = b.x - j.x,
      bz = b.z - j.z,
      px = x - j.x,
      pz = z - j.z
    const det = cross(ax, az, bx, bz)
    if (Math.abs(det) < 1e-9) continue
    const u = cross(px, pz, bx, bz) / det,
      v = cross(ax, az, px, pz) / det
    if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8) return j.y + u * (a.y - j.y) + v * (b.y - j.y)
  }
  return null
}
export function junctionDistance(j: RoadJunction, x: number, z: number) {
  let distance = Infinity,
    y = j.y
  for (let i = 0; i < j.asphalt.length; i++) {
    const a = j.asphalt[i],
      b = j.asphalt[(i + 1) % j.asphalt.length],
      dx = b.x - a.x,
      dz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t)
    if (d < distance) {
      distance = d
      y = a.y + (b.y - a.y) * t
    }
  }
  return { distance, y }
}
