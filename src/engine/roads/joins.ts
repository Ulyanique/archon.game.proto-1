import type { RoadRoute, RoadSegment } from './types'

function join(a: RoadSegment, startA: boolean, b: RoadSegment, startB: boolean) {
  if (a.kind !== 'surface' || b.kind !== 'surface' || a.width !== b.width) return
  const sign = startA === startB ? -1 : 1
  const ax = -(a.b.z - a.a.z) / a.length,
    az = (a.b.x - a.a.x) / a.length
  const bx = (-(b.b.z - b.a.z) / b.length) * sign,
    bz = ((b.b.x - b.a.x) / b.length) * sign
  const denominator = 1 + ax * bx + az * bz
  if (denominator < 0.1) throw new Error('Road reversal requires an engineered hairpin, not an unbounded mitre')
  const offset = { x: (ax + bx) / denominator, z: (az + bz) / denominator }
  a[startA ? 'startOffset' : 'endOffset'] = offset
  b[startB ? 'startOffset' : 'endOffset'] = { x: offset.x * sign, z: offset.z * sign }
}
/** Store shared cross-sections on the route, not per chunk: independent square
 * ends leave wedges and let the inner shoulder cross the asphalt. */
export function joinRoadSegments(segments: RoadSegment[]) {
  for (let i = 1; i < segments.length; i++) {
    const a = segments[i - 1],
      b = segments[i]
    if (Math.hypot(a.b.x - b.a.x, a.b.z - b.a.z) < 1e-6) join(a, false, b, true)
  }
  return segments
}
/** Two route ends are still a bend, not a multi-arm junction. The latter keep
 * perpendicular openings trimmed by the separate junction topology. */
export function joinRoadEndpoints(routes: readonly RoadRoute[]) {
  const ends = new Map<string, { segment: RoadSegment; start: boolean }[]>()
  for (const r of routes)
    for (const start of [true, false]) {
      const s = start ? r.segments[0] : r.segments.at(-1)
      if (!s) continue
      const p = start ? s.a : s.b,
        key = `${p.x},${p.z}`
      const list = ends.get(key) ?? []
      list.push({ segment: s, start })
      ends.set(key, list)
    }
  for (const list of ends.values()) if (list.length === 2) join(list[0].segment, list[0].start, list[1].segment, list[1].start)
}
