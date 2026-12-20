import { CHUNK } from '../terrain/config'

/** Conservative X/Z footprint including the whole next displacement, in either direction. */
export function physicsChunkBounds(px: number, pz: number, radius: number, dx = 0, dz = 0) {
  return {
    minX: Math.floor((px + Math.min(0, dx) - radius) / CHUNK),
    maxX: Math.floor((px + Math.max(0, dx) + radius) / CHUNK),
    minZ: Math.floor((pz + Math.min(0, dz) - radius) / CHUNK),
    maxZ: Math.floor((pz + Math.max(0, dz) + radius) / CHUNK),
  }
}

/** Rank a candidate chunk by time along a predicted path, penalizing chunks off the corridor. */
export function projectedPathChunkPriority(
  cx: number,
  cz: number,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  basePriority: number,
) {
  const vx = toX - fromX,
    vz = toZ - fromZ,
    lengthSq = vx * vx + vz * vz,
    chunkX = (cx + 0.5) * CHUNK,
    chunkZ = (cz + 0.5) * CHUNK,
    t = lengthSq > 1e-8 ? Math.max(0, Math.min(1, ((chunkX - fromX) * vx + (chunkZ - fromZ) * vz) / lengthSq)) : 0,
    distance = Math.hypot(chunkX - fromX - vx * t, chunkZ - fromZ - vz * t)
  // Keep the path axis ahead of its broad one-chunk safety margin, even when
  // the first on-corridor chunk is farther along the forecast segment.
  return basePriority + t * 0.1 + (distance / CHUNK) * 0.5
}
