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
