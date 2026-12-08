import { CHUNK } from '../terrain'
import { cache, chunkKey, storeChunk, type NavChunk } from './cache'
import { rasterizeObstacles, rasterizeUpperLevels } from './obstacles'
import { rasterizeTerrain } from './terrain-mask'

// Совместимые live exports: состояние кэша не копируется в координатор.
export { cache, chunkKey, builds, navStats, navReset, type NavChunk } from './cache'
export { boxBlocks } from './obstacles'

export function build(cx: number, cz: number): NavChunk {
  const blocked = new Uint8Array(44 * 44)
  const x0 = cx * CHUNK,
    z0 = cz * CHUNK
  rasterizeTerrain(blocked, x0, z0)
  const specs = rasterizeObstacles(blocked, cx, cz, x0, z0)
  const levels = rasterizeUpperLevels(specs, x0, z0)
  return storeChunk(cx, cz, blocked, levels)
}

export function chunkAt(cx: number, cz: number): NavChunk {
  return cache.get(chunkKey(cx, cz)) ?? build(cx, cz)
}
