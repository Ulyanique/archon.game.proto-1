import { MAX_CACHE } from './config'

export interface NavChunk {
  blocked: Uint8Array
  built: number
}

export const cache = new Map<string, NavChunk>()

export let builds = 0

export const navStats = () => ({ chunks: cache.size, builds })

export const chunkKey = (cx: number, cz: number) => cx + ',' + cz

// Единственный владелец счётчика; timestamp и вытеснение следуют после растеризации.
export function storeChunk(cx: number, cz: number, blocked: Uint8Array): NavChunk {
  builds++
  const nc: NavChunk = { blocked, built: Date.now() }
  cache.set(chunkKey(cx, cz), nc)
  if (cache.size > MAX_CACHE) {
    let oldest: string | null = null
    let t = Infinity
    for (const [k, v] of cache)
      if (v.built < t) {
        t = v.built
        oldest = k
      }
    if (oldest) cache.delete(oldest)
  }
  return nc
}

/** Сбросить кеш (новая игра, смена качества мира) */
export function navReset() {
  cache.clear()
}
