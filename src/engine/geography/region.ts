import { fbm, ridged, smooth } from '../noise'

// Eastern fault-bounded catchment: an uplifted plateau drains through one canyon
// to a coastal shelf and deep basin. Metres; the original desert west of 2200 is unchanged.
export const REGION_START = 2200
export const SEA_LEVEL = -24
export const RIVER_SOURCE = 2800
export function coastX(z: number) {
  return 6200 + 160 * Math.sin(z * 0.0009) + 60 * Math.sin(z * 0.003)
}
export function riverZ(x: number) {
  const t = x - RIVER_SOURCE
  return 360 + 110 * Math.sin(t / 480) + 45 * Math.sin(t / 210)
}
export function riverSlope(x: number) {
  const t = x - RIVER_SOURCE
  return (110 / 480) * Math.cos(t / 480) + (45 / 210) * Math.cos(t / 210)
}
let lo = 5900,
  hi = 6600
for (let i = 0; i < 40; i++) {
  const x = (lo + hi) / 2
  if (x < coastX(riverZ(x))) lo = x
  else hi = x
}
export const RIVER_MOUTH = (lo + hi) / 2
export function riverLevel(x: number) {
  return SEA_LEVEL + 72 * Math.max(0, Math.min(1, (RIVER_MOUTH - x) / (RIVER_MOUTH - RIVER_SOURCE)))
}
export function riverWidth(x: number) {
  return (8 + 22 * smooth(RIVER_SOURCE, RIVER_MOUTH, x)) * smooth(RIVER_SOURCE, RIVER_SOURCE + 120, x)
}
export function riverDistance(x: number, z: number) {
  return Math.abs(z - riverZ(x)) / Math.sqrt(1 + riverSlope(x) ** 2)
}

/** Signed horizontal coverage. Positive inside water, independent of mesh/physics state. */
export function waterShape(x: number, z: number) {
  if (x < REGION_START) return null
  const sea = x - coastX(z),
    river = Math.min(riverWidth(x) - riverDistance(x, z), x - RIVER_SOURCE, RIVER_MOUTH + 64 - x)
  const inRiver = river > sea
  const level = inRiver ? riverLevel(x) : SEA_LEVEL
  const slope = riverSlope(x),
    current = inRiver ? 0.65 + 0.45 * smooth(RIVER_SOURCE, RIVER_MOUTH, x) : 0
  return {
    level,
    coverage: Math.max(sea, river),
    kind: inRiver ? ('river' as const) : sea < 1400 ? ('sea' as const) : ('ocean' as const),
    flowX: current / Math.sqrt(1 + slope * slope),
    flowZ: (current * slope) / Math.sqrt(1 + slope * slope),
  }
}

export function regionalHeight(x: number, z: number, legacy: number) {
  if (x <= REGION_START) return legacy
  const shore = x - coastX(z)
  let h: number
  if (shore >= 0) {
    // Continental shelf -> slope -> deep basin. No horizontal "bottomless water" plane.
    const depth = 0.04 + Math.min(shore, 1000) * 0.06 + 1300 * smooth(1000, 5000, shore)
    h = SEA_LEVEL - depth + fbm(x * 0.001, z * 0.001, 3) * Math.min(35, shore * 0.012)
  } else {
    const ridgeZ = -650 + 180 * Math.sin(x / 850)
    const mountains = 440 * Math.exp(-(((z - ridgeZ) / 410) ** 2)) * (0.35 + 0.65 * ridged(x * 0.002, z * 0.002, 3))
    const plateau = riverLevel(x) + 85 + fbm(x * 0.0016, z * 0.0016, 3) * 30 + mountains
    const beach = SEA_LEVEL + -shore * 0.12 + fbm(x * 0.012, z * 0.012, 2) * Math.min(2, -shore * 0.025)
    h = beach + (plateau - beach) * smooth(40, 600, -shore)
    if (x > RIVER_SOURCE - 150 && x < RIVER_MOUTH + 64) {
      const distance = riverDistance(x, z),
        width = riverWidth(x),
        depth = 2.4 + 1.6 * smooth(RIVER_SOURCE, RIVER_MOUTH, x)
      const u = Math.min(1, distance / Math.max(0.1, width))
      const bed = riverLevel(x) + depth * (u * u - 1)
      const blend = (1 - smooth(width, width + 100, distance)) * smooth(RIVER_SOURCE - 150, RIVER_SOURCE + 30, x)
      h += (bed - h) * blend
    }
  }
  return legacy + (h - legacy) * smooth(REGION_START, 2700, x)
}

/** Keep sites/land encounters outside river banks and shore. */
export function habitable(x: number, z: number, radius = 0) {
  if (x + radius < REGION_START) return true
  for (const [dx, dz] of [
    [0, 0],
    [-radius, 0],
    [radius, 0],
    [0, -radius],
    [0, radius],
  ]) {
    const w = waterShape(x + dx, z + dz)
    if (w && w.coverage > -45) return false
  }
  return true
}
