import type { CallLine, Outcome, RadioCall, Shift } from './types'

export const CUTS_PER_SHIFT = 3
/** Доверие слушателей: за живой эфир растёт, за тишину посреди безобидной фразы падает. */
const TRUST = { line: 0.6, silence: -4, shift: 4 }
const clamp = (value: number) => Math.max(0, Math.min(100, value))

export const startShift = (night: number, calls: RadioCall[], trust: number): Shift => ({ night, calls, call: 0, line: 0, cuts: CUTS_PER_SHIFT, log: [], trust: clamp(trust), done: calls.length === 0 })
export const pendingLine = (shift: Shift): CallLine | null => (shift.done ? null : shift.calls[shift.call].lines[shift.line])

function step(shift: Shift, cut: boolean): Shift {
  const line = pendingLine(shift)
  if (!line || (cut && shift.cuts <= 0)) return shift
  const next: Shift = { ...shift, log: [...shift.log, { call: shift.call, line: shift.line, cut }], cuts: shift.cuts - Number(cut), trust: clamp(shift.trust + (cut ? (line.mark ? 0 : TRUST.silence) : TRUST.line)) }
  if (shift.line + 1 < shift.calls[shift.call].lines.length) next.line = shift.line + 1
  else if (shift.call + 1 < shift.calls.length) { next.call = shift.call + 1; next.line = 0 }
  else { next.done = true; next.trust = clamp(next.trust + TRUST.shift) }
  return next
}
export const airLine = (shift: Shift) => step(shift, false)
export const cutLine = (shift: Shift) => step(shift, true)

/** Время на решение: длинную фразу читают дольше. Не уложились — она просто уходит в эфир. */
export const lineSeconds = (line: CallLine) => Math.max(6, Math.min(14, 4 + line.text.length / 14))

export interface CallResult { call: RadioCall; outcome: Outcome; cut: boolean }
/** Исход каждого завершённого звонка. Оборванный на середине звонок последствий не имеет. */
export function results(shift: Shift): CallResult[] {
  return shift.calls.flatMap((call, index) => {
    const records = shift.log.filter((record) => record.call === index)
    if (records.length < call.lines.length) return []
    const cut = records.some((record) => record.cut && call.lines[record.line].mark)
    return [{ call, cut, outcome: cut && call.cut ? call.cut : call.aired }]
  })
}
