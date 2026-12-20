import { TUNNEL_CLEARANCE, type RoadKind, type RoadPoint, type RoadPlanOptions } from './types'

/** Compare a straight vertical alignment against the ENTIRE corridor, not just endpoints. */
export function alignment(a: RoadPoint, b: RoadPoint, options: RoadPlanOptions, structures: boolean) {
  const length = Math.hypot(b.x - a.x, b.z - a.z),
    grade = Math.abs(b.y - a.y) / length
  if (!length || grade > (options.maxGrade ?? 0.1)) return null
  let cut = 0,
    fill = 0,
    earth = 0
  const n = Math.ceil(length / 4),
    nx = -(b.z - a.z) / length,
    nz = (b.x - a.x) / length
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      x = a.x + (b.x - a.x) * t,
      z = a.z + (b.z - a.z) * t,
      y = a.y + (b.y - a.y) * t
    if (options.blocked?.(x, z)) return null
    for (const side of [-3.8, 0, 3.8]) {
      const d = options.height(x + nx * side, z + nz * side) - y
      cut = Math.max(cut, d)
      fill = Math.max(fill, -d)
      earth += Math.abs(d) / (n + 1) / 3
    }
  }
  let kind: RoadKind = 'surface'
  // Shallow cut/fill only. Major works must be justified against a surface detour.
  if (cut > 1.35 || fill > 1.35) {
    if (!structures || length < 32) return null
    if (fill > 2.5 && cut < 0.9) kind = 'bridge'
    else if (cut > TUNNEL_CLEARANCE + 1 && fill < 0.9) kind = 'tunnel'
    else return null
  }
  const multiplier = kind === 'surface' ? 1 : kind === 'bridge' ? 2.7 : 4.2
  return {
    kind,
    cost:
      length * (multiplier + grade * grade * 90 + (kind === 'surface' ? earth * 0.7 : 0)) +
      (kind === 'surface' ? 0 : 30),
  }
}
