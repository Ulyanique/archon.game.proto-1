import { G } from '../store'
import { EVENT_BY_ID, type EventKind } from './catalog'

export interface ActiveEvent {
  kind: EventKind
  x: number
  z: number
  startedH: number
  cell: string
}

/** Событие, замеченное игроком (для HUD и журнала) */
export interface EventRecord {
  kind: EventKind
  name: string
  note: string
  timeH: number
  x: number
  z: number
}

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
