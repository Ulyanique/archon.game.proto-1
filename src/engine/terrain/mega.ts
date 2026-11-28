import { ARCH, RAID, RELAY } from '../../game/story'
import { hash2 } from '../noise'
import { SEED } from './config'
import { type Mega } from './types'

// ───── мега-структуры на горизонте ─────
export const MEGA_CELL = 900

export function megaForCell(i: number, j: number): Mega | null {
  if (hash2(i, j, SEED + 91) > 0.62) return null
  const x = i * MEGA_CELL + (hash2(i, j, SEED + 92) - 0.5) * 520
  const z = j * MEGA_CELL + (hash2(i, j, SEED + 93) - 0.5) * 520
  if (Math.hypot(x, z) < 520) return null
  for (const f of [ARCH, RAID, RELAY]) if (Math.hypot(x - f.x, z - f.z) < 330) return null
  const q = hash2(i, j, SEED + 94)
  const type = q < 0.4 ? 'spire' : q < 0.75 ? 'slab' : 'cooling'
  return {
    id: `m${i}_${j}`,
    x,
    z,
    type,
    seed: Math.floor(hash2(i, j, SEED + 95) * 1e9),
    w: 70 + hash2(i, j, 96) * 70,
    h: 260 + hash2(i, j, 97) * 380,
  }
}
