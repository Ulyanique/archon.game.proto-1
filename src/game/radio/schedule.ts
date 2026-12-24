import { hash2 } from '../../engine/noise'
import { PEOPLE_CALLS } from './calls/people'
import { ROAD_CALLS } from './calls/roads'
import { stormCall } from './calls/storm'
import type { RadioCall } from './types'

export const CALLS: readonly RadioCall[] = [...PEOPLE_CALLS, ...ROAD_CALLS]
const OPENS = 20, CLOSES = 5
/** Номер ночи: вечер и предутренние часы — одна смена. */
export const nightOf = (time: number) => Math.floor((time - 12) / 24)
export const onAirHours = (time: number) => { const hour = ((time % 24) + 24) % 24; return hour >= OPENS || hour < CLOSES }

/** Звонки ночи. Повторяются только тогда, когда остальные уже звучали. */
export function callsOfNight(time: number, trust: number, heard: readonly string[], allowed: (call: RadioCall) => boolean = () => true): RadioCall[] {
  const night = nightOf(time), wanted = trust >= 70 ? 4 : 3, order = (call: RadioCall) => hash2(night, CALLS.indexOf(call), 4411)
  const pool = CALLS.filter(allowed).sort((a, b) => Number(heard.includes(a.id)) - Number(heard.includes(b.id)) || order(a) - order(b))
  const picked = pool.slice(0, wanted - 1)
  // Погода звучит каждую смену, но не всегда первой.
  picked.splice(Math.floor(hash2(night, 3, 4412) * (picked.length + 1)), 0, stormCall(time, night))
  return picked
}
