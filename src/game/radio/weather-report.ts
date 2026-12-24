import { forecast, frontOfSlot, sideOf, SLOT_HOURS, type StormFront } from '../../engine/weather/front'

export interface StormOutlook { front: StormFront; /** Через сколько часов кромка дойдёт до посёлка. */ hours: number }
/** Ближайшая буря, которая заденет посёлок в пределах горизонта. */
export function stormOutlook(time: number, horizon = 24): StormOutlook | null {
  const slot = Math.floor(time / SLOT_HOURS)
  for (let id = slot; id <= slot + Math.ceil(horizon / SLOT_HOURS); id++) {
    const front = frontOfSlot(id)
    if (!front || front.end < time) continue
    const from = Math.max(time, front.start), { phase, hours } = forecast(front, from, 0, 0)
    if (phase === 'inside') return { front, hours: 0 }
    if (phase !== 'coming' || from - time + hours > horizon) continue
    return { front, hours: from - time + hours }
  }
  return null
}
/** Настоящая метеосводка: по ней проверяют слова звонящих и планируют вылазки. */
export function stormReport(time: number): string {
  const next = stormOutlook(time)
  if (!next) return 'Метеосводка: в ближайшие сутки бури на посёлок не идут.'
  const kind = next.front.hot ? 'горячая буря, пыль фонит' : 'пыльная буря', side = sideOf(next.front.dirX, next.front.dirZ)
  return next.hours < 0.5 ? `Метеосводка: над посёлком ${kind}.` : `Метеосводка: с ${side} идёт ${kind}, у посёлка через ${Math.round(next.hours) || 1} ч.`
}
