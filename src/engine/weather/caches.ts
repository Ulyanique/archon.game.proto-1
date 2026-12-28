import { hash2 } from '../noise'
import { X } from '../ctx'
import { chunkKey } from '../events/shared'
import { spawnSpec } from '../interact'
import { heightAt } from '../terrain'
import { siteAt } from '../terrain/sites'
import { waterAt } from '../water/column'
import { CACHE_CELL, cacheInCell, recentFronts, type StormCache } from './front'

const NEAR = 90, FORGET = 130
const LOOT: readonly [string, number][][] = [
  [['d_water', 2], ['m_stim', 1]], [['c_scrap', 6], ['e_battery', 1]], [['a_9mm', 24], ['f_ration', 1]], [['m_radaway', 1], ['e_battery', 2]], [['t_lantern', 1], ['e_battery', 1]],
]
/** Тайник не должен висеть над обрывом, стоять в воде или посреди посёлка. */
export function placeable({ x, z }: { x: number; z: number }) {
  const y = heightAt(x, z), site = siteAt(x, z)
  if (waterAt(x, z) || (site && Math.hypot(site.x - x, site.z - z) < site.r + 12)) return false
  return Math.max(Math.abs(heightAt(x + 1, z) - y), Math.abs(heightAt(x, z + 1) - y)) < 0.35
}
/** Вскрытые бурей тайники вокруг точки. */
export function cachesNear(time: number, x: number, z: number, radius: number): StormCache[] {
  const found: StormCache[] = [], ci = Math.floor(x / CACHE_CELL), cj = Math.floor(z / CACHE_CELL), reach = Math.ceil(radius / CACHE_CELL)
  for (const front of recentFronts(time)) for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
    const cache = cacheInCell(front, time, ci + i, cj + j)
    if (cache && Math.hypot(cache.x - x, cache.z - z) <= radius && placeable(cache)) found.push(cache)
  }
  return found
}

/** Ставит тайники рядом с игроком. Объекты принадлежат чанку и уходят вместе с ним, «открыто» хранит флаг. */
export class StormCaches {
  private readonly spawned = new Map<string, StormCache>()
  update(time: number) {
    const { x, z } = X.player.pos
    for (const [id, cache] of this.spawned) if (Math.hypot(cache.x - x, cache.z - z) > FORGET) this.spawned.delete(id)
    for (const cache of cachesNear(time, x, z, NEAR)) {
      const key = chunkKey(cache.x, cache.z)
      if (this.spawned.has(cache.id) || !X.world.chunks.has(key)) continue
      this.spawned.set(cache.id, cache)
      if (X.interactables.some((item) => item.id === `c:${cache.id}`)) continue
      const roll = Math.floor(hash2(cache.x, cache.z, 77) * LOOT.length)
      spawnSpec({ id: cache.id, k: 'container', x: cache.x, y: heightAt(cache.x, cache.z) - 0.35, z: cache.z, ry: hash2(cache.x, cache.z, 78) * 6.28, scale: 0.85, name: 'Вскрытый бурей тайник', loot: cache.hot ? [...LOOT[roll], ['m_radaway', 1]] : LOOT[roll] }, key)
    }
  }
  clear() { this.spawned.clear() }
}
