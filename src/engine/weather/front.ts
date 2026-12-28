import { hash2, mulberry } from '../noise'

/**
 * Маршрут бури — чистая функция игрового времени. Сохранять нечего: тот же час даёт ту же бурю
 * на том же месте после загрузки, сна и на карте.
 */
export interface StormFront {
  id: number
  /** Игровые часы, от начала до ухода с карты. */
  start: number
  end: number
  /** Направление движения, единичный вектор. */
  dirX: number
  dirZ: number
  /** Точка, через которую проходит середина пути. */
  x: number
  z: number
  /** Сколько метров полоса проходит от старта до середины пути. */
  approach: number
  /** Метров за игровой час. */
  speed: number
  /** Глубина полосы и половина её ширины, м. */
  length: number
  width: number
  strength: number
  /** Горячая буря несёт радиоактивную пыль. */
  hot: boolean
}

/** Одна попытка бури на столько игровых часов. */
export const SLOT_HOURS = 30
/** Путь начинается и кончается за пределами видимости. */
export const REACH = 4200
const cache = new Map<number, StormFront | null>()

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const ease = (from: number, to: number, value: number) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t) }

export function frontOfSlot(slot: number): StormFront | null {
  if (!Number.isInteger(slot) || slot < 0) return null
  if (cache.has(slot)) return cache.get(slot)!
  const random = mulberry(7717 + slot * 613)
  const quiet = random() < 0.18 && slot > 0
  const heading = (random() - 0.5) * 1.3, nearHub = slot === 0 || random() < 0.6
  const x = nearHub ? (random() - 0.5) * 1400 : 800 + random() * 5200, z = nearHub ? (random() - 0.5) * 1400 : random() * 1000 - 300
  // Старт всегда западнее посёлка: буря приходит, а не возникает над головой.
  const approach = REACH + Math.max(0, x)
  const speed = 620 + random() * 260, duration = (approach + REACH) / speed
  // Первая буря не приходит, пока игрок осваивается.
  const calm = slot === 0 ? 13 : 1
  const start = slot * SLOT_HOURS + calm + random() * (SLOT_HOURS - duration - calm - 1)
  const front: StormFront | null = quiet ? null : {
    id: slot, start, end: start + duration, dirX: Math.cos(heading), dirZ: Math.sin(heading), x, z, approach, speed,
    length: 900 + random() * 900, width: 1100 + random() * 900, strength: 0.62 + random() * 0.38, hot: random() < 0.22 && slot > 1,
  }
  if (cache.size > 64) cache.clear()
  cache.set(slot, front)
  return front
}
export function activeFront(time: number): StormFront | null {
  const front = frontOfSlot(Math.floor(time / SLOT_HOURS))
  return front && time >= front.start && time <= front.end ? front : null
}

/** Точка лежит за линией старта: полоса через неё не проходила и не пройдёт. */
const behindStart = (front: StormFront, along: number, lead: number) => along + lead < -front.approach
/** Положение точки относительно полосы: along — вперёд по ходу от передней кромки, across — вбок от оси. */
export function toFront(front: StormFront, time: number, x: number, z: number) {
  const dx = x - front.x, dz = z - front.z, lead = (time - front.start) * front.speed - front.approach
  return { along: dx * front.dirX + dz * front.dirZ - lead, across: dz * front.dirX - dx * front.dirZ, lead }
}
/** Сила бури в точке: крутая передняя стена, длинный хвост, мягкие края. */
export function frontStrength(front: StormFront, time: number, x: number, z: number) {
  if (time < front.start || time > front.end) return 0
  const { along, across } = toFront(front, time, x, z)
  if (along > 90 || along < -front.length || Math.abs(across) > front.width) return 0
  // Набирает силу в начале пути и слабеет в конце: ничего не включается рывком.
  const life = ease(0, 0.5, time - front.start) * ease(0, 0.5, front.end - time)
  return front.strength * life * (1 - ease(-160, 90, along)) * (1 - ease(front.length * 0.55, front.length, -along)) * (1 - ease(front.width * 0.72, front.width, Math.abs(across)))
}

const SIDES = ['запада', 'северо-запада', 'севера', 'северо-востока', 'востока', 'юго-востока', 'юга', 'юго-запада']
/** Сторона, откуда дует. Север — отрицательный z, восток — положительный x. */
export const sideOf = (dirX: number, dirZ: number) => SIDES[(Math.round(Math.atan2(dirZ, dirX) / (Math.PI / 4)) + 8) % 8]

export type StormPhase = 'none' | 'coming' | 'inside' | 'passed'
/** Что ждёт точку: далеко ли кромка и через сколько игровых часов она придёт. */
export function forecast(front: StormFront | null, time: number, x: number, z: number): { phase: StormPhase; meters: number; hours: number } {
  if (!front) return { phase: 'none', meters: 0, hours: 0 }
  const { along, across, lead } = toFront(front, time, x, z)
  if (Math.abs(across) > front.width * 0.95 || behindStart(front, along, lead)) return { phase: 'none', meters: 0, hours: 0 }
  if (along > 0) return { phase: 'coming', meters: along, hours: along / front.speed }
  return { phase: along > -front.length * 0.9 ? 'inside' : 'passed', meters: 0, hours: 0 }
}

/** Клетка поиска вскрытых тайников. */
export const CACHE_CELL = 280
const CACHE_HOURS = 20
export interface StormCache { id: string; x: number; z: number; hot: boolean }
/** Тайник, который эта буря открыла в клетке, если хвост уже прошёл. Держится до следующей погоды. */
export function cacheInCell(front: StormFront, time: number, ci: number, cj: number): StormCache | null {
  if (hash2(ci, cj, 9100 + front.id) > 0.42) return null
  const x = (ci + 0.15 + hash2(ci, cj, 9200 + front.id) * 0.7) * CACHE_CELL, z = (cj + 0.15 + hash2(ci, cj, 9300 + front.id) * 0.7) * CACHE_CELL
  const { along, across, lead } = toFront(front, time, x, z)
  if (Math.abs(across) > front.width * 0.8 || along > -front.length || behindStart(front, along, lead)) return null
  return (-along - front.length) / front.speed > CACHE_HOURS ? null : { id: `storm:${front.id}:${ci}:${cj}`, x, z, hot: front.hot }
}
/** Бури, следы которых ещё могут лежать в мире: нынешняя и предыдущая. */
export function recentFronts(time: number): StormFront[] {
  const slot = Math.floor(time / SLOT_HOURS)
  return [frontOfSlot(slot), frontOfSlot(slot - 1)].filter((front): front is StormFront => !!front && time >= front.start)
}
