import { ARCH, RAID, RELAY } from '../../game/story'
import { naturalHeightAt } from '../terrain/natural'
import { siteAt, siteForCell } from '../terrain/sites'
import { planRoad } from './planner'
import type { RoadRoute, RoadSegment } from './types'

let routes: RoadRoute[] | undefined
const buckets = new Map<string, RoadSegment[]>()
const CELL = 64
export function roadNetwork(): RoadRoute[] {
  if (routes) return routes
  // Roads serve actual supply destinations. No fabricated city/landform to showcase an engineering structure.
  const gate = { x: 0, z: 52 },
    junction = { x: 0, z: 112 },
    east = { x: 112, z: 112 },
    northeast = { x: 112, z: -112 }
  const links: [string, { x: number; z: number }, { x: number; z: number }][] = [
    ['gate', gate, junction],
    ['east', junction, east],
    ['archive', east, { x: ARCH.x, z: ARCH.z + 56 }],
    ['relay', junction, { x: RELAY.x, z: RELAY.z + 56 }],
    ['bypass', east, northeast],
    ['north', northeast, { x: RAID.x, z: RAID.z + 56 }],
  ]
  const south = siteForCell(0, 1)
  if (south) links.push(['south', junction, { x: south.x, z: south.z - south.r - 20 }])
  routes = links.map(([id, a, b]) =>
    planRoad(id, a, b, {
      height: naturalHeightAt,
      blocked: (x, z) => {
        const s = siteAt(x, z)
        if (s?.type === 'hub' && Math.abs(x) < 5 && z >= 50) return false
        return !!s && Math.hypot(x - s.x, z - s.z) < s.r + 6
      },
    }),
  )
  for (const r of routes)
    for (const s of r.segments) {
      for (
        let z = Math.floor((Math.min(s.a.z, s.b.z) - 12) / CELL);
        z <= Math.floor((Math.max(s.a.z, s.b.z) + 12) / CELL);
        z++
      )
        for (
          let x = Math.floor((Math.min(s.a.x, s.b.x) - 12) / CELL);
          x <= Math.floor((Math.max(s.a.x, s.b.x) + 12) / CELL);
          x++
        ) {
          const k = x + ',' + z
          ;(buckets.get(k) ?? buckets.set(k, []).get(k)!).push(s)
        }
    }
  return routes
}
export function roadsNear(x: number, z: number): readonly RoadSegment[] {
  roadNetwork()
  return buckets.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) ?? []
}
export function projectRoad(s: RoadSegment, x: number, z: number) {
  const dx = s.b.x - s.a.x,
    dz = s.b.z - s.a.z
  const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / (s.length * s.length)))
  return { t, distance: Math.hypot(x - s.a.x - t * dx, z - s.a.z - t * dz), y: s.a.y + (s.b.y - s.a.y) * t }
}
export function roadAt(x: number, z: number, pad = 0) {
  let best: { segment: RoadSegment; distance: number; y: number; t: number } | null = null
  for (const segment of roadsNear(x, z)) {
    const radius = segment.width / 2 + pad
    if (
      x < Math.min(segment.a.x, segment.b.x) - radius ||
      x > Math.max(segment.a.x, segment.b.x) + radius ||
      z < Math.min(segment.a.z, segment.b.z) - radius ||
      z > Math.max(segment.a.z, segment.b.z) + radius
    )
      continue
    const p = projectRoad(segment, x, z)
    if (p.distance > segment.width / 2 + pad || (best && p.distance >= best.distance)) continue
    best = { ...p, segment }
  }
  return best
}

let junctionCache: { x: number; y: number; z: number; degree: number }[] | undefined
export function roadJunctions() {
  if (junctionCache) return junctionCache
  const nodes = new Map<string, { x: number; y: number; z: number; degree: number }>()
  for (const route of roadNetwork())
    for (const p of [route.segments[0].a, route.segments.at(-1)!.b]) {
      const key = p.x + ',' + p.z,
        n = nodes.get(key)
      if (n) n.degree++
      else nodes.set(key, { ...p, degree: 1 })
    }
  return (junctionCache = [...nodes.values()].filter((n) => n.degree >= 3))
}

let tunnelCache: boolean | undefined
export function hasRoadTunnels() {
  return (tunnelCache ??= roadNetwork().some((r) => r.segments.some((s) => s.kind === 'tunnel')))
}
