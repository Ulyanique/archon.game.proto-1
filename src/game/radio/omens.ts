import type { EventKind } from '../events'
import type { Omen } from './types'

interface StoredOmen { mul: number; until: number }
export const omenKey = (event: EventKind) => `omen:${event}`
/** Флаг живёт в сохранении, поэтому читаем его как чужие данные. */
export function storedOmen(omen: Omen, time: number): StoredOmen { return { mul: Math.max(0.2, Math.min(3, omen.mul)), until: time + omen.hours } }
/** Множители частоты событий, действующие сейчас. */
export function omenWeights(flags: Readonly<Record<string, unknown>>, time: number): Partial<Record<EventKind, number>> {
  const weights: Partial<Record<EventKind, number>> = {}
  for (const event of ['caravan', 'anomaly', 'ambush', 'trader'] as const) {
    const omen = flags[omenKey(event)] as Partial<StoredOmen> | undefined
    if (omen && typeof omen.mul === 'number' && Number.isFinite(omen.mul) && typeof omen.until === 'number' && omen.until > time) weights[event] = omen.mul
  }
  return weights
}
