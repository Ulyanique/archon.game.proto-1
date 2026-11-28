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
  {
    id: 'caravan',
    name: 'Караван',
    desc: 'Колонна с грузом: торговцы и охрана. Можно купить, продать или отобрать.',
    minDist: 120,
    cooldownH: 6,
    weight: 3,
  },
  {
    id: 'anomaly',
    name: 'Аномалия',
    desc: 'Сгусток излучения и тишины. Внутри — артефакт, снаружи — смерть.',
    minDist: 200,
    cooldownH: 5,
    weight: 3,
  },
  { id: 'ambush', name: 'Засада', desc: 'Тихие места не бывают пустыми. Кто-то уже ждал.', minDist: 160, cooldownH: 3, weight: 4 },
  {
    id: 'trader',
    name: 'Бродячий торговец',
    desc: 'Одинокий караванщик с редким товаром и слухами.',
    minDist: 90,
    cooldownH: 8,
    weight: 2,
  },
]

export const EVENT_BY_ID: Record<EventKind, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<EventKind, EventDef>
