import { evalCond } from '../logic/conditions'
import { applyEffects } from '../logic/effects'
import { setFlag } from '../logic/flags'
import { gainXp } from '../logic/progression'
import { advanceTime } from '../logic/time'
import { G, useGame } from '../store'
import { omenKey, storedOmen } from './omens'
import { callsOfNight, nightOf, onAirHours } from './schedule'
import { results, startShift, type CallResult } from './shift'
import type { Shift } from './types'

const SHIFT_HOURS = 2
const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [])
export const airTrust = () => { const value = G().flags['air:trust']; return typeof value === 'number' && Number.isFinite(value) ? value : 40 }
/** Выйти в эфир можно раз за ночь. */
export const canGoOnAir = () => onAirHours(G().time) && G().flags['air:night'] !== nightOf(G().time)

export const openShift = (): Shift => startShift(nightOf(G().time), callsOfNight(G().time, airTrust(), list(G().flags['air:heard']), (call) => evalCond(call.if)), airTrust())

/**
 * Применяет исходы звонков, которые уже закончились, и только их. Вызывается после каждого звонка,
 * поэтому закрытое посреди смены окно ничего не теряет, а повторный вызов ничего не удваивает.
 */
export function settleCalls(shift: Shift): CallResult[] {
  const { flags } = G(), settled = flags['air:night'] === shift.night && typeof flags['air:settled'] === 'number' ? flags['air:settled'] : 0
  const finished = results(shift), fresh = finished.slice(settled)
  if (!fresh.length) return []
  const heard = [...new Set([...list(flags['air:heard']), ...fresh.map(({ call }) => call.id)])]
  useGame.setState((s) => ({ flags: { ...s.flags, 'air:night': shift.night, 'air:settled': finished.length, 'air:trust': Math.round(shift.trust), 'air:heard': heard.slice(-40) } }))
  for (const { outcome } of fresh) {
    applyEffects(outcome.eff)
    if (outcome.omen) setFlag(omenKey(outcome.omen.event), storedOmen(outcome.omen, G().time))
    gainXp(20)
  }
  advanceTime((SHIFT_HOURS * fresh.length) / shift.calls.length)
  return fresh
}
