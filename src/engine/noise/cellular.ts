/** Deterministic, tileable 2D cellular (Worley) noise for procedural surfaces. */
function cellHash(x: number, z: number, seed: number) {
  let h = Math.imul(x | 0, 0x1f123bb5) ^ Math.imul(z | 0, 0x5f356495) ^ Math.imul(seed | 0, 0x6c8e9cf5)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return (h ^ (h >>> 16)) >>> 0
}

const unit = (x: number, z: number, seed: number) => cellHash(x, z, seed) / 4294967296
const wrapCell = (cell: number, period: number) => ((cell % period) + period) % period

/**
 * Returns normalized distance to the nearest seeded feature point in a periodic grid.
 * `periodX` and `periodZ` are integer cell counts; translating by either period repeats
 * the field exactly, so sampled texture edges can tile without introducing a seam.
 */
export function cellular2Periodic(x: number, z: number, periodX: number, periodZ: number, seed = 0) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 0
  if (!Number.isInteger(periodX) || periodX < 1 || !Number.isInteger(periodZ) || periodZ < 1) {
    throw new RangeError('Cellular noise periods must be positive integer cell counts')
  }

  const ix = Math.floor(x)
  const iz = Math.floor(z)
  let nearestSquared = 2
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx
      const cz = iz + dz
      const wrappedX = wrapCell(cx, periodX)
      const wrappedZ = wrapCell(cz, periodZ)
      const featureX = cx + unit(wrappedX, wrappedZ, seed)
      const featureZ = cz + unit(wrappedX, wrappedZ, seed ^ 0x9e3779b9)
      const ddx = x - featureX
      const ddz = z - featureZ
      nearestSquared = Math.min(nearestSquared, ddx * ddx + ddz * ddz)
    }
  }
  return Math.min(1, Math.sqrt(nearestSquared) / Math.SQRT2)
}
