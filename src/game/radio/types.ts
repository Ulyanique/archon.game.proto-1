import type { EventKind } from '../events'
import type { Cond, Eff } from '../story'

/** Сдвиг частоты событий мира на несколько игровых часов: эфир слышат не только друзья. */
export interface Omen { event: EventKind; mul: number; hours: number }
export interface Outcome { eff?: Eff[]; omen?: Omen; /** Что стало известно утром. */ news: string }
export interface CallLine {
  text: string
  /** Реплика, от которой зависит исход звонка. */
  mark?: boolean
}
export interface RadioCall {
  id: string
  caller: string
  topic: string
  /** Справка редактора: на что обратить внимание. Не подсказывает ответ. */
  brief: string
  lines: CallLine[]
  if?: Cond
  aired: Outcome
  /** Нет у звонков без опасной реплики: резать в них нечего. */
  cut?: Outcome
}
export interface LineRecord { call: number; line: number; cut: boolean }
/** Смена целиком. Меняется только функциями `shift.ts`, поэтому легко проверяется без интерфейса. */
export interface Shift {
  night: number
  calls: RadioCall[]
  call: number
  line: number
  /** Сколько склеек осталось на плёнке. */
  cuts: number
  log: LineRecord[]
  trust: number
  done: boolean
}
