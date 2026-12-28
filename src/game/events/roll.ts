import { hash2 } from '../../engine/noise'
import { EVENT_BY_ID, EVENTS, type EventKind } from './catalog'

/** Сколько игровых часов должно пройти между событиями одного типа */
export function eventCooldownLeft(kind: EventKind, timeH: number, lastH: number | undefined): number {
  if (lastH === undefined) return 0
  return Math.max(0, EVENT_BY_ID[kind].cooldownH - (timeH - lastH))
}

/** Детерминированный выбор события для клетки мира: одинаков в одном и том же месте. `bias` — слухи: чаще или реже обычного. */
export function rollEvent(cx: number, cz: number, timeH: number, distanceFromHub: number, bias: Partial<Record<EventKind, number>> = {}): EventKind | null {
  if (distanceFromHub < 60) return null
  const r = hash2(cx, cz, 917)
  // «окно события» — 22% клеток; сдвиг окна во времени даёт смену событий каждые ~4 часа
  const phase = (r + timeH * 0.05) % 1
  if (phase > 0.22) return null
  const pick = hash2(cx, cz, 553) + (Math.floor(timeH / 4) % 7) * 0.03
  const avail = EVENTS.filter((e) => distanceFromHub >= e.minDist)
  if (!avail.length) return null
  const weight = (e: (typeof avail)[number]) => e.weight * (bias[e.id] ?? 1)
  const total = avail.reduce((a, e) => a + weight(e), 0)
  let acc = (pick % 1) * total
  for (const e of avail) {
    acc -= weight(e)
    if (acc <= 0) return e.id
  }
  return avail[avail.length - 1].id
}
