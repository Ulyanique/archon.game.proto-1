/** Переносные фонари: сколько света осталось и где он стоит. Чистые функции над флагами сохранения. */
export interface Lantern { id: string; x: number; y: number; z: number; ry: number; /** Игровой час, когда сядет батарея. */ until: number }

export const LANTERN_ITEM = 't_lantern'
export const LANTERN_HOURS = 10
export const MAX_LANTERNS = 24
const KEY = 'lanterns', SPARE = 'lanterns:spare', NEXT = 'lanterns:next'
type Flags = Readonly<Record<string, unknown>>

const finite = (...values: unknown[]) => values.every((value) => typeof value === 'number' && Number.isFinite(value))
/** Сохранение читаем как чужие данные: битая запись пропускается, остальные фонари горят. */
export function placedLanterns(flags: Flags): Lantern[] {
  const list = flags[KEY]
  if (!Array.isArray(list)) return []
  return (list as (Partial<Lantern> | null)[]).filter((item): item is Lantern => !!item && typeof item.id === 'string' && finite(item.x, item.y, item.z, item.ry, item.until)).slice(0, MAX_LANTERNS)
}
/** Остаток часов в фонарях из рюкзака, которые уже горели. */
const spares = (flags: Flags): number[] => (Array.isArray(flags[SPARE]) ? (flags[SPARE] as unknown[]).filter((hours): hours is number => finite(hours)).map((hours) => Math.max(0, Math.min(LANTERN_HOURS, hours))) : [])
export const hoursLeft = (lantern: Lantern, time: number) => Math.max(0, Math.min(LANTERN_HOURS, lantern.until - time))

/** Ставит фонарь. `carried` — сколько их в рюкзаке: сначала расходуются полные. */
export function withPlaced(flags: Flags, at: Pick<Lantern, 'x' | 'y' | 'z' | 'ry'>, time: number, carried: number): Record<string, unknown> | null {
  const list = placedLanterns(flags)
  if (carried < 1 || list.length >= MAX_LANTERNS) return null
  const used = spares(flags).sort((a, b) => b - a).slice(0, carried), hours = used.length < carried ? LANTERN_HOURS : used.shift()!
  const next = finite(flags[NEXT]) ? (flags[NEXT] as number) : 1
  return { ...flags, [KEY]: [...list, { ...at, id: `lantern:${next}`, until: time + hours }], [SPARE]: used, [NEXT]: next + 1 }
}
/** Забирает фонарь вместе с остатком заряда: переставлять можно, накрутить часы нельзя. */
export function withTaken(flags: Flags, id: string, time: number): Record<string, unknown> | null {
  const list = placedLanterns(flags), lantern = list.find((item) => item.id === id)
  return lantern ? { ...flags, [KEY]: list.filter((item) => item !== lantern), [SPARE]: [...spares(flags), hoursLeft(lantern, time)] } : null
}
export function withRefilled(flags: Flags, id: string, time: number): Record<string, unknown> | null {
  const list = placedLanterns(flags)
  return list.some((item) => item.id === id) ? { ...flags, [KEY]: list.map((item) => (item.id === id ? { ...item, until: time + LANTERN_HOURS } : item)) } : null
}
