import type { RoadJunction } from './junctions'
import * as THREE from 'three'
import { naturalHeightAt } from '../terrain/natural'
import { TUNNEL_CLEARANCE, ROAD_SHOULDER, type RoadSegment } from './types'

export type RoadMaterial = 'asphalt' | 'shoulder' | 'marking' | 'concrete' | 'steel'
export interface RoadGeometry {
  material: RoadMaterial
  vertices: Float32Array
  indices: Uint32Array
  solid: boolean
}
export type RoadGeometryStepObserver = (phase: string, elapsedMs: number, detail?: string) => void
/** Pure mesh builder shared by renderer, Rapier and synthetic engineering tests. Coordinates are world metres. */
export function* createRoadGeometrySteps(
  segments: readonly RoadSegment[],
  height: (x: number, z: number) => number = naturalHeightAt,
  junctions: readonly RoadJunction[] = [],
  ownsJunction: (j: RoadJunction) => boolean = () => true,
  observer?: RoadGeometryStepObserver,
): Generator<void, RoadGeometry[], void> {
  const data = new Map<RoadMaterial, number[]>()
  const push = (m: RoadMaterial, ...v: number[]) => {
    const a = data.get(m) ?? []
    a.push(...v)
    data.set(m, a)
  }
  const quad = (m: RoadMaterial, a: number[], b: number[], c: number[], d: number[]) =>
    push(m, a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2], a[0], a[1], a[2], d[0], d[1], d[2], c[0], c[1], c[2])
  for (const s of segments) {
    const started = observer ? performance.now() : 0
    let from = 0,
      to = 1
    for (const j of junctions) {
      const cut = j.cuts.get(s.id)
      if (cut) {
        from = Math.max(from, cut.from)
        to = Math.min(to, cut.to)
      }
    }
    if (to - from < 1e-8) {
      if (observer) observer('segment-skip', performance.now() - started, s.id)
      yield
      continue
    }
    const dx = (s.b.x - s.a.x) / s.length,
      dz = (s.b.z - s.a.z) / s.length,
      nx = -dz,
      nz = dx
    // Junction cuts retain a perpendicular opening; ordinary route endpoints
    // share one mitred section with the neighbouring strip (even across chunks).
    const start = from === 0 ? (s.startOffset ?? { x: nx, z: nz }) : { x: nx, z: nz }
    const end = to === 1 ? (s.endOffset ?? { x: nx, z: nz }) : { x: nx, z: nz }
    const offset = (t: number, axis: 'x' | 'z') => start[axis] + ((end[axis] - start[axis]) * (t - from)) / (to - from)
    const at = (t: number, side: number, up = 0) => [
      s.a.x + dx * s.length * t + offset(t, 'x') * side,
      s.a.y + (s.b.y - s.a.y) * t + up,
      s.a.z + dz * s.length * t + offset(t, 'z') * side,
    ]
    const floor = 0.06,
      half = s.width / 2,
      crownCache = new Map<number, number>()
    const crown = (t: number) => {
      let v = crownCache.get(t)
      if (v === undefined) {
        const p = at(t, 0)
        v = 0.045 * junctions.reduce((acc, j) => Math.min(acc, Math.max(0, Math.min(1, (Math.hypot(p[0] - j.x, p[2] - j.z) - j.reach) / 8))), 1)
        crownCache.set(t, v)
      }
      return v
    }
    let paintFrom = from,
      paintTo = to
    const startPoint = at(from, 0),
      endPoint = at(to, 0)
    for (const j of junctions) {
      const limit = j.reach + 3,
        da = Math.hypot(startPoint[0] - j.x, startPoint[2] - j.z),
        db = Math.hypot(endPoint[0] - j.x, endPoint[2] - j.z)
      if (da < limit) paintFrom = Math.max(paintFrom, from + (limit - da) / s.length)
      if (db < limit) paintTo = Math.min(paintTo, to - (limit - db) / s.length)
    }
    const ribbon = (m: RoadMaterial, l: number, r: number, up: number, t0 = from, t1 = to) =>
      quad(m, at(t0, l, up), at(t1, l, up), at(t1, r, up), at(t0, r, up))
    // Small crown (1.5%); asphalt, shoulder and deck have the same physical vertices.
    quad('asphalt', at(from, -half, floor), at(to, -half, floor), at(to, 0, floor + crown(to)), at(from, 0, floor + crown(from)))
    quad('asphalt', at(from, 0, floor + crown(from)), at(to, 0, floor + crown(to)), at(to, half, floor), at(from, half, floor))
    if (s.kind === 'surface') {
      // Same 6 cm inner edge as asphalt, tapering to the earthwork level over
      // ROAD_SHOULDER. This is load-bearing geometry, not a floating decal.
      quad('shoulder', at(from, -half - ROAD_SHOULDER), at(to, -half - ROAD_SHOULDER), at(to, -half, floor), at(from, -half, floor))
      quad('shoulder', at(from, half, floor), at(to, half, floor), at(to, half + ROAD_SHOULDER), at(from, half + ROAD_SHOULDER))
    }
    // Painted edge lines. Centre dashes use world distance, rather than one dash for every tiny fillet.
    ribbon('marking', -half + 0.18, -half + 0.28, 0.072)
    ribbon('marking', half - 0.28, half - 0.18, 0.072)
    if (paintTo > paintFrom) {
      // 4 m dash / 4 m gap, measured along the route (including diagonal/curved sections).
      for (let d = Math.floor(s.chainage / 8) * 8; d < s.chainage + s.length; d += 8) {
        const start = Math.max(paintFrom * s.length, d - s.chainage),
          end = Math.min(paintTo * s.length, d + 4 - s.chainage)
        if (end > start)
          quad(
            'marking',
            at(start / s.length, -0.055, floor + crown(start / s.length) + 0.01),
            at(end / s.length, -0.055, floor + crown(end / s.length) + 0.01),
            at(end / s.length, 0.055, floor + crown(end / s.length) + 0.01),
            at(start / s.length, 0.055, floor + crown(start / s.length) + 0.01),
          )
      }
    }
    const box = (m: RoadMaterial, t: number, side: number, up: number, w: number, h: number, l: number, followGrade = true) => {
      const g = new THREE.BoxGeometry(w, h, l),
        q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz))
      // Align structural beams/deck with both road heading and longitudinal grade.
      const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.atan2(s.b.y - s.a.y, s.length))
      if (followGrade) q.multiply(pitch)
      g.applyQuaternion(q)
      g.translate(...(at(t, side, up) as [number, number, number]))
      const n = g.toNonIndexed(),
        positions = n.attributes.position.array as ArrayLike<number>,
        target = data.get(m) ?? []
      for (let i = 0; i < positions.length; i++) target.push(positions[i])
      data.set(m, target)
      g.dispose()
      n.dispose()
    }
    if (s.kind === 'bridge') {
      box('concrete', 0.5, 0, -0.22, s.width + 0.5, 0.5, s.length + 0.05)
      for (const side of [-half, half]) {
        box('steel', 0.5, side, 0.9, 0.12, 0.14, s.length)
        box('steel', 0.5, side, -0.65, 0.25, 0.8, s.length)
      }
      const count = Math.max(1, Math.ceil(s.length / 12))
      for (let i = 0; i <= count; i++) {
        const t = i / count,
          p = at(t, 0),
          bed = height(p[0], p[2]),
          top = p[1] - 0.5,
          h = Math.max(0.3, top - bed + 0.6)
        box('concrete', t, 0, -0.5 - h / 2, 1.2, h, 1.2, false)
        box('concrete', t, 0, bed - p[1] - 0.25, 3, 0.5, 2.5, false)
        for (const side of [-half, half]) box('steel', t, side, 0.45, 0.1, 0.9, 0.1)
      }
    } else if (s.kind === 'tunnel') {
      // Continuous foundation aprons close the coarse terrain cut beside the lining.
      // They sit outside the clear roadway, embedded in the excavated ground.
      for (const side of [-1, 1]) box('concrete', 0.5, side * (half + 1.9), -0.15, 3.8, 0.4, s.length + 4)

      for (const side of [-half - 0.55, half + 0.55])
        box('concrete', 0.5, side, TUNNEL_CLEARANCE / 2, 0.6, TUNNEL_CLEARANCE, s.length + 0.1)
      box('concrete', 0.5, 0, TUNNEL_CLEARANCE + 0.25, s.width + 1.7, 0.5, s.length + 0.1)
      // Portal frames sit outside the clear width. No colliding fake door across the opening.
      for (const t of [0, 1]) {
        for (const side of [-half - 0.75, half + 0.75]) box('concrete', t, side, 2.5, 0.9, 5, 0.8)
        box('concrete', t, 0, 4.8, s.width + 2.4, 0.8, 0.8)
      }
    }
    if (observer) observer('segment', performance.now() - started, s.id)
    yield
  }
  for (const j of junctions) {
    if (!ownsJunction(j)) {
      if (observer) observer('junction-skip', 0, `${j.x},${j.z}`)
      yield
      continue
    }
    const at = (p: { x: number; y: number; z: number }, up: number) => [p.x, p.y + up, p.z]
    for (let i = 0; i < j.asphalt.length; i++) {
      const started = observer ? performance.now() : 0,
        k = (i + 1) % j.asphalt.length,
        a = j.asphalt[i],
        b = j.asphalt[k]
      const centre = at(j, 0.06),
        next = at(b, 0.06),
        current = at(a, 0.06)
      push('asphalt', centre[0], centre[1], centre[2], next[0], next[1], next[2], current[0], current[1], current[2])
      if (!a.opening) quad('shoulder', at(a, 0.06), at(j.shoulder[i], 0), at(j.shoulder[k], 0), at(b, 0.06))
      // Do not paint a stripe across an incoming carriageway. Only the connected kerb return.
      if (!a.opening)
        quad('marking', at(j.paintInner[i], 0.072), at(j.paintOuter[i], 0.072), at(j.paintOuter[k], 0.072), at(j.paintInner[k], 0.072))
      if (observer) observer('junction-triangle', performance.now() - started, `${j.x},${j.z}:${i}`)
      yield
    }
  }
  const output: RoadGeometry[] = []
  for (const [material, vertices] of data) {
    const started = observer ? performance.now() : 0,
      indices = new Uint32Array(vertices.length / 3)
    for (let i = 0; i < indices.length; i++) indices[i] = i
    output.push({
      material,
      vertices: new Float32Array(vertices),
      indices,
      solid: material !== 'marking',
    })
    if (observer) observer('material-finalize', performance.now() - started, material)
    yield
  }
  return output
}

/** Synchronous facade retained for explicit startup boundaries and equivalence tests. */
export function roadGeometry(
  segments: readonly RoadSegment[],
  height = naturalHeightAt,
  junctions: readonly RoadJunction[] = [],
  ownsJunction: (j: RoadJunction) => boolean = () => true,
): RoadGeometry[] {
  const steps = createRoadGeometrySteps(segments, height, junctions, ownsJunction)
  let result = steps.next()
  while (!result.done) result = steps.next()
  return result.value
}
