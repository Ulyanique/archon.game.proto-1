import { PROC_LOGS } from '../../../game/story'
import { hash2, mulberry, smooth } from '../../noise'
import type { B } from '../builder'
import type { Rnd } from '../types'
import type { GenerationContext } from './context'
import { createFurnishing } from './furnishing'
import { createLoot } from './loot'

export function createGenerationContext(b: B, r: Rnd = b.r): GenerationContext {
  // Основной поток определяет застройку/добычу; мебель получает прежний отдельный seed.
  const fr = mulberry(hash2(b.s.x, b.s.z) + 977)
  const { furn, furnishRoom } = createFurnishing(b, fr)
  const { pick, loot } = createLoot(r)
  const termId = () => 'proc:' + Math.floor(r() * PROC_LOGS.length) + ':' + Math.floor(r() * PROC_LOGS.length)
  const danger = smooth(100, 1800, Math.hypot(b.s.x, b.s.z))
  return { b, r, fr, furn, furnishRoom, pick, loot, termId, danger }
}
