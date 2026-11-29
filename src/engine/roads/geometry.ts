import * as THREE from 'three'
import { naturalHeightAt } from '../terrain/natural'
import { TUNNEL_CLEARANCE, type RoadSegment } from './types'

export type RoadMaterial = 'asphalt' | 'shoulder' | 'marking' | 'concrete' | 'steel'
export interface RoadGeometry {
  material: RoadMaterial
  vertices: Float32Array
  indices: Uint32Array
  solid: boolean
}
/** Pure mesh builder shared by renderer, Rapier and synthetic engineering tests. Coordinates are world metres. */
export function roadGeometry(
  segments: readonly RoadSegment[],
  height = naturalHeightAt,
  junctions: readonly { x: number; y: number; z: number }[] = [],
): RoadGeometry[] {
  const data = new Map<RoadMaterial, number[]>()
  const push = (m: RoadMaterial, v: number[]) => {
    const a = data.get(m) ?? []
    a.push(...v)
    data.set(m, a)
  }
  const quad = (m: RoadMaterial, a: number[], b: number[], c: number[], d: number[]) =>
    push(m, [...a, ...c, ...b, ...a, ...d, ...c])
  for (const s of segments) {
    const dx = (s.b.x - s.a.x) / s.length,
      dz = (s.b.z - s.a.z) / s.length,
      nx = -dz,
      nz = dx
    const at = (t: number, side: number, up = 0) => [
      s.a.x + dx * s.length * t + nx * side,
      s.a.y + (s.b.y - s.a.y) * t + up,
      s.a.z + dz * s.length * t + nz * side,
    ]
    const floor = 0.06,
      half = s.width / 2
    const nearJunction = junctions.some((j) => Math.hypot((s.a.x + s.b.x) / 2 - j.x, (s.a.z + s.b.z) / 2 - j.z) < 9)
    const ribbon = (m: RoadMaterial, l: number, r: number, up: number, t0 = 0, t1 = 1) =>
      quad(m, at(t0, l, up), at(t1, l, up), at(t1, r, up), at(t0, r, up))
    // Small crown (1.5%); asphalt, shoulder and deck have the same physical vertices.
    quad('asphalt', at(0, -half, floor), at(1, -half, floor), at(1, 0, floor + 0.045), at(0, 0, floor + 0.045))
    quad('asphalt', at(0, 0, floor + 0.045), at(1, 0, floor + 0.045), at(1, half, floor), at(0, half, floor))
    if (s.kind === 'surface') {
      ribbon('shoulder', -half - 1, -half, 0.055)
      ribbon('shoulder', half, half + 1, 0.055)
    }
    // Painted edge lines. Centre dashes use world distance, rather than one dash for every tiny fillet.
    if (!nearJunction) {
      ribbon('marking', -half + 0.18, -half + 0.28, 0.072)
      ribbon('marking', half - 0.28, half - 0.18, 0.072)
      // 4 m dash / 4 m gap, measured along the route (including diagonal/curved sections).
      for (let d = Math.floor(s.chainage / 8) * 8; d < s.chainage + s.length; d += 8) {
        const from = Math.max(0, d - s.chainage),
          to = Math.min(s.length, d + 4 - s.chainage)
        if (to > from) ribbon('marking', -0.055, 0.055, 0.115, from / s.length, to / s.length)
      }
    }
    const box = (
      m: RoadMaterial,
      t: number,
      side: number,
      up: number,
      w: number,
      h: number,
      l: number,
      followGrade = true,
    ) => {
      const g = new THREE.BoxGeometry(w, h, l),
        q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz))
      // Align structural beams/deck with both road heading and longitudinal grade.
      const pitch = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        -Math.atan2(s.b.y - s.a.y, s.length),
      )
      if (followGrade) q.multiply(pitch)
      g.applyQuaternion(q)
      g.translate(...(at(t, side, up) as [number, number, number]))
      const n = g.toNonIndexed()
      push(m, Array.from(n.attributes.position.array))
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
  }
  for (const j of junctions)
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2,
        b = ((i + 1) / 32) * Math.PI * 2
      push('asphalt', [
        j.x,
        j.y + 0.06,
        j.z,
        j.x + Math.sin(a) * 6,
        j.y + 0.06,
        j.z + Math.cos(a) * 6,
        j.x + Math.sin(b) * 6,
        j.y + 0.06,
        j.z + Math.cos(b) * 6,
      ])
    }
  return [...data].map(([material, vertices]) => ({
    material,
    vertices: new Float32Array(vertices),
    indices: Uint32Array.from({ length: vertices.length / 3 }, (_, i) => i),
    solid: material !== 'marking' && material !== 'shoulder',
  }))
}
