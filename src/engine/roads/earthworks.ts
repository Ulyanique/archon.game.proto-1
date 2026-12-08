import { junctionHeightAt, junctionDistance } from './junctions'
import { smooth } from '../noise'
import { roadAt, roadJunctions } from './network'
import { TUNNEL_CLEARANCE, ROAD_SHOULDER } from './types'

/** Roadbed modifies the SAME height samples used by terrain rendering and Rapier. */
export function roadbedHeight(x: number, z: number, natural: number) {
  const hit = roadAt(x, z, 5)
  if (hit?.segment.kind === 'surface' && hit.distance <= hit.segment.width / 2) return hit.y
  for (const j of roadJunctions()) {
    if (x < j.bounds.minX - 5 || x > j.bounds.maxX + 5 || z < j.bounds.minZ - 5 || z > j.bounds.maxZ + 5) continue
    const inside = junctionHeightAt(j, x, z) ?? junctionHeightAt(j, x, z, true)
    if (inside !== null) return inside
    const edge = junctionDistance(j, x, z)
    if (edge.distance < 5) return natural + (edge.y - natural) * (1 - smooth(ROAD_SHOULDER, 5, edge.distance))
  }
  return surfaceRoadbedHeight(natural, hit)
}
/** Pure earthwork blend, also used by the engineering lab. */
export function surfaceRoadbedHeight(
  natural: number,
  hit: { segment: { kind: string; width: number }; y: number; distance: number } | null,
) {
  if (!hit || hit.segment.kind !== 'surface') return natural
  const half = hit.segment.width / 2
  const blend = 1 - smooth(half + ROAD_SHOULDER, half + 5, hit.distance)
  return natural + (hit.y - natural) * blend
}
/** Keep terrain overburden over a tunnel, remove only the actual portal's intersecting surface. */
export function tunnelOpening(x: number, y: number, z: number, pad = 0) {
  const hit = roadAt(x, z, 1.2 + pad)
  return !!hit && hit.segment.kind === 'tunnel' && y < hit.y + TUNNEL_CLEARANCE + 0.7 && y > hit.y - 1.5
}
/** Navigation can follow the floor while terrain height queries retain the roof above it. */
export function roadFloor(x: number, z: number) {
  const r = roadAt(x, z)
  return r ? r.y + 0.06 : null
}
