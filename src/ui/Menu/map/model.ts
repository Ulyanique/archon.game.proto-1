import { waterAt } from '../../../engine/water/column'
import { CHUNK, heightAt, radAt } from '../../../engine/terrain'
import { LANDS, landWeights, type Land } from '../../../engine/lands'

/** Цвет ландшафта на карте: множитель к яркости высоты. */
const LAND_INK: Record<Land, readonly [number, number, number]> = {
  steppe: [0.85, 0.9, 0.8], mesa: [1.12, 0.74, 0.52], dunes: [1.2, 1, 0.64], craters: [0.58, 0.55, 0.54], salt: [1.35, 1.34, 1.26], deadwood: [0.62, 0.78, 0.5],
}
export const colCache = new Map<string, string>()

export function chunkColor(cx: number, cz: number): string {
  const k = cx + ',' + cz
  let c = colCache.get(k)
  if (c) return c
  const x = cx * CHUNK + CHUNK / 2,
    z = cz * CHUNK + CHUNK / 2
  const water=waterAt(x,z)
  if(water){c=water.kind==='river'?'#396e73':water.depth>100?'#183745':'#285363';colCache.set(k,c);return c}
  const h = heightAt(x, z),
    r = radAt(x, z)
  const l = Math.max(0.15, Math.min(0.75, 0.3 + h / 120))
  const weights = landWeights(x, z), ink = [0, 1, 2].map((axis) => LANDS.reduce((sum, land) => sum + weights[land] * LAND_INK[land][axis]!, 0))
  const R = Math.round(255 * Math.min(1, l * ink[0]! + r * 0.1)),
    G = Math.round(255 * Math.min(1, l * ink[1]! + r * 0.25)),
    B = Math.round(255 * Math.max(0, Math.min(1, l * ink[2]! - r * 0.1)))
  c = `rgb(${R},${G},${B})`
  colCache.set(k, c)
  return c
}

export const MAP_KINDS = [
  { id: 'hub', name: 'Поселения', color: '#6fa86a' },
  { id: 'archive', name: 'Объект К', color: '#c0463a' },
  { id: 'hostile', name: 'Опасные', color: '#b8603a' },
  { id: 'site', name: 'Прочие сайты', color: '#d9962b' },
] as const

export type MapKind = (typeof MAP_KINDS)[number]['id']

export const kindOf = (type: string): MapKind =>
  type === 'hub' || type === 'hamlet' ? 'hub' : type === 'archive' ? 'archive' : type === 'raidcamp' || type === 'camp' ? 'hostile' : 'site'
