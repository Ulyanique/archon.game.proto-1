import { CHUNK } from '../../terrain'
import { projectedPathChunkPriority } from '../physics-footprint'

export interface PreparationPin {
  cx: number
  cz: number
  r: number
  priority: number
  fromX: number
  fromZ: number
  toX: number
  toZ: number
}

/** Чанк входит в круг, если его номер не дальше радиуса с этой прибавкой. */
export const LOAD_MARGIN = 0.4
export function effectiveStreamingRadius(viewRadius: number, limit: number | null) {
  return limit === null ? viewRadius : Math.min(viewRadius, Math.max(0, Math.floor(limit)))
}

export interface PlannedChunk {
  cx: number
  cz: number
  priority: number
  pathPriority: number
  physical: boolean
}

export function planChunkUpdates(
  pc: number,
  pr: number,
  viewR: number,
  physR: number,
  preparations: Iterable<PreparationPin>,
): { ordered: PlannedChunk[]; pinned: Set<string> } {
  const want = new Map<string, PlannedChunk>()
  const pinned = new Set<string>()
  for (let j = -viewR; j <= viewR; j++)
    for (let i = -viewR; i <= viewR; i++) {
      const d = Math.hypot(i, j)
      if (d <= viewR + LOAD_MARGIN) {
        const physical = d <= physR + 0.3
        // Keep the player's current cell first, then let the projected corridor outrank
        // the broad safety ring; all remain ahead of cosmetic work as their priority allows.
        const priority = physical && d < 0.5 ? -1 : d
        want.set(`${pc + i},${pr + j}`, { cx: pc + i, cz: pr + j, priority, pathPriority: Infinity, physical })
      }
    }
  for (const p of preparations)
    for (let j = -p.r; j <= p.r; j++)
      for (let i = -p.r; i <= p.r; i++) {
        const cx = p.cx + i,
          cz = p.cz + j,
          key = `${cx},${cz}`,
          old = want.get(key)
        pinned.add(key)
        // The current cell stays first; projected transport chunks outrank the broad safety ring.
        const stationary = p.fromX === p.toX && p.fromZ === p.toZ,
          forecastPriority = stationary
            ? p.priority + Math.hypot(i, j) * 0.1
            : projectedPathChunkPriority(cx, cz, p.fromX, p.fromZ, p.toX, p.toZ, p.priority),
          pathPriority = stationary ? (old?.pathPriority ?? Infinity) : Math.min(old?.pathPriority ?? Infinity, forecastPriority)
        want.set(key, {
          cx,
          cz,
          priority: Math.min(old?.priority ?? Infinity, forecastPriority),
          pathPriority,
          physical: true,
        })
      }
  return { ordered: [...want.values()].sort((a, b) => a.priority - b.priority), pinned }
}

export const chunkKey = (x: number, z: number) => `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`
