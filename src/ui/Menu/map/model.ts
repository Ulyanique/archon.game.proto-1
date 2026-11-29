import { waterAt } from '../../../engine/water/column'
import { CHUNK, heightAt, radAt } from '../../../engine/terrain'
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
  const R = Math.round(255 * (l * 0.85 + r * 0.1)),
    G = Math.round(255 * (l * 0.9 + r * 0.25)),
    B = Math.round(255 * (l * 0.8 - r * 0.1))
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
