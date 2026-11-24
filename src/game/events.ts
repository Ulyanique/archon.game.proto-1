// Динамические события в мире: караван, аномалия, засада, бродячий торговец.
// Чистая логика выбора (детерминирована позицией и временем), спавн — в engine/events.ts.
import { G } from './store'
import { hash2 } from '../engine/noise'

export type EventKind = 'caravan' | 'anomaly' | 'ambush' | 'trader'

export interface EventDef {
  id: EventKind
  name: string
  desc: string
  /** минимальное расстояние от хаба, м */
  minDist: number
  /** минимальный игровой час между повторами (0 — не повторяется в той же сессии) */
  cooldownH: number
  weight: number
}

export const EVENTS: EventDef[] = [
  { id: 'caravan', name: 'Караван', desc: 'Колонна с грузом: торговцы и охрана. Можно купить, продать или отобрать.', minDist: 120, cooldownH: 6, weight: 3 },
  { id: 'anomaly', name: 'Аномалия', desc: 'Сгусток излучения и тишины. Внутри — артефакт, снаружи — смерть.', minDist: 200, cooldownH: 5, weight: 3 },
  { id: 'ambush', name: 'Засада', desc: 'Тихие места не бывают пустыми. Кто-то уже ждал.', minDist: 160, cooldownH: 3, weight: 4 },
  { id: 'trader', name: 'Бродячий торговец', desc: 'Одинокий караванщик с редким товаром и слухами.', minDist: 90, cooldownH: 8, weight: 2 },
]

export const EVENT_BY_ID: Record<EventKind, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<EventKind, EventDef>

/** Сколько игровых часов должно пройти между событиями одного типа */
export function eventCooldownLeft(kind: EventKind, timeH: number, lastH: number | undefined): number {
  if (lastH === undefined) return 0
  return Math.max(0, EVENT_BY_ID[kind].cooldownH - (timeH - lastH))
}

/** Детерминированный выбор события для клетки мира: одинаков в одном и том же месте. */
export function rollEvent(cx: number, cz: number, timeH: number, distanceFromHub: number): EventKind | null {
  if (distanceFromHub < 60) return null
  const r = hash2(cx, cz, 917)
  // «окно события» — 22% клеток; сдвиг окна во времени даёт смену событий каждые ~4 часа
  const phase = (r + timeH * 0.05) % 1
  if (phase > 0.22) return null
  const pick = hash2(cx, cz, 553) + (Math.floor(timeH / 4) % 7) * 0.03
  const avail = EVENTS.filter((e) => distanceFromHub >= e.minDist)
  if (!avail.length) return null
  const total = avail.reduce((a, e) => a + e.weight, 0)
  let acc = (pick % 1) * total
  for (const e of avail) { acc -= e.weight; if (acc <= 0) return e.id }
  return avail[avail.length - 1].id
}

export interface ActiveEvent { kind: EventKind; x: number; z: number; startedH: number; cell: string }

/** Событие, замеченное игроком (для HUD и журнала) */
export interface EventRecord { kind: EventKind; name: string; note: string; timeH: number; x: number; z: number }

export function eventNote(kind: EventKind, x: number, z: number): EventRecord {
  const d = Math.round(Math.hypot(x, z))
  const where = `к ${d} м от Приёмной-9`
  const notes: Record<EventKind, string> = {
    caravan: `Караван замечен ${where}: дым, скот, охрана.`,
    anomaly: `Аномалия ${where}: Гейгер захлёбывается, воздух звенит.`,
    ambush: `Засада ${where}! Рейдеры ждали именно вас.`,
    trader: `Бродячий торговец ${where}. У него есть то, что не продают в лавках.`,
  }
  return { kind, name: EVENT_BY_ID[kind].name, note: notes[kind], timeH: G().time, x, z }
}
