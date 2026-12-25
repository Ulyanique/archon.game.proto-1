/**
 * Входы в пещеры в настоящем мире: реальный рельеф и реальные запреты (сайты, штольня, вода, дороги).
 * Результат детерминирован и кэшируется по чанку. Пока флаг `?volumeCaves=1` выключен, входов нет:
 * рельеф не меняется вообще.
 */
import { CHUNK, SEED } from '../terrain/config'
import { heightAt } from '../terrain/height'
import { siteAt } from '../terrain/sites'
import { waterShape } from '../geography/region'
import { roadsNear } from '../roads/network'
import { aboveMine } from '../subsurface/layout'
import { CAVE_BLOCK, CAVE_MINE_PAD, proceduralCave } from './cave-field'
import { type Entrance, type EntranceEnv, entranceInChunk, planEntrance } from './entrances'

let active = false
const cache = new Map<string, Entrance[]>()

/** Включается вместе с флагом объёмных пещер (см. `init.ts`). */
export function setCaveEntrancesActive(on: boolean) {
  active = on
}

export function caveEntrancesActive(): boolean {
  return active
}

/** Запрет застройки для входа: сайт, штольня с запасом, вода и дорога. */
export const worldEntranceEnv: EntranceEnv = {
  ground: (x, z) => heightAt(x, z),
  blocked: (x, z) => {
    if (siteAt(x, z)) return true
    if (aboveMine(x, z, CAVE_MINE_PAD)) return true
    const water = waterShape(x, z)
    if (water && water.coverage > -20) return true
    return roadsNear(x, z).length > 0
  },
}

/** Входы, лежащие целиком в чанке. Пусто, если объёмные пещеры выключены. */
export function chunkEntrances(cx: number, cz: number): Entrance[] {
  if (!active) return []
  const key = cx + ',' + cz
  const hit = cache.get(key)
  if (hit) return hit
  const found: Entrance[] = []
  const x0 = cx * CHUNK, z0 = cz * CHUNK
  // Блоки, которые могут дать вход в этом чанке: соседние блоки тоже проверяем, вход берётся по блобу.
  for (let bx = Math.floor((x0 - CAVE_BLOCK) / CAVE_BLOCK); bx <= Math.floor((x0 + CHUNK + CAVE_BLOCK) / CAVE_BLOCK); bx++)
    for (let bz = Math.floor((z0 - CAVE_BLOCK) / CAVE_BLOCK); bz <= Math.floor((z0 + CHUNK + CAVE_BLOCK) / CAVE_BLOCK); bz++) {
      const blobs = proceduralCave(SEED, bx, bz)
      if (!blobs) continue
      const e = planEntrance(blobs[0], worldEntranceEnv)
      if (e && entranceInChunk(e, cx, cz, CHUNK)) found.push(e)
    }
  cache.set(key, found)
  return found
}

/** Сброс кэша для тестов. */
export function clearEntranceCache() {
  cache.clear()
}
