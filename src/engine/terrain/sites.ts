import { ARCH, RAID, RELAY } from '../../game/story'
import { hash2, mulberry } from '../noise'
import { baseTerrain } from './base'
import { SEED, SITE_CELL } from './config'
import { type Site } from './types'

export const NAMES_A = ['Станция', 'Узел', 'Депо', 'Цех', 'Шлюз', 'Блок', 'Секция', 'Пункт', 'Склад', 'Терминал']

export const NAMES_B = [
  'Нулевая',
  'Тихая',
  'Ржавая',
  'Сорок Седьмая',
  'Забытая',
  'Зелёная',
  'Северная',
  'Девятая',
  'Дальняя',
  'Серая',
  'Пятая',
  'Угольная',
]

export const siteCache = new Map<string, Site | null>()

export function siteForCell(ci: number, cj: number): Site | null {
  const key = ci + ',' + cj
  const c = siteCache.get(key)
  if (c !== undefined) return c
  let s: Site | null = null
  const mk = (id: string, x: number, z: number, r: number, type: string, name: string): Site => ({
    id,
    ci,
    cj,
    x,
    z,
    r,
    type,
    name,
    y0: baseTerrain(x, z),
  })
  if (ci === 0 && cj === 0) s = { id: 'hub', ci, cj, x: 0, z: 0, r: 56, type: 'hub', name: 'Приёмная-9', y0: 0 }
  else if (ci === 1 && cj === 0) s = mk('archive', ARCH.x, ARCH.z, 38, 'archive', 'Объект К')
  else if (ci === 0 && cj === -1) s = mk('raid', RAID.x, RAID.z, 30, 'raidcamp', 'Лагерь «Ржавая Лампа»')
  else if (ci === -1 && cj === 0) s = mk('relay', RELAY.x, RELAY.z, 30, 'relay', 'Релейная станция «Тишина»')
  else {
    const p = hash2(ci, cj, SEED + 1)
    if (p > 0.58) {
      const q = hash2(ci, cj, SEED + 2)
      const type = q < 0.28 ? 'ruin' : q < 0.46 ? 'camp' : q < 0.62 ? 'bunker' : q < 0.78 ? 'outpost' : q < 0.88 ? 'lab' : 'hamlet'
      const r = type === 'hamlet' ? 36 : 28
      const ox = (hash2(ci, cj, SEED + 3) - 0.5) * 2 * (SITE_CELL / 2 - 125)
      const oz = (hash2(ci, cj, SEED + 4) - 0.5) * 2 * (SITE_CELL / 2 - 125)
      const rr = mulberry(Math.floor(hash2(ci, cj, SEED + 5) * 1e9))
      const nm =
        type === 'hamlet'
          ? `Посёлок «${NAMES_B[Math.floor(rr() * NAMES_B.length)]}»`
          : `${NAMES_A[Math.floor(rr() * NAMES_A.length)]} ${NAMES_B[Math.floor(rr() * NAMES_B.length)]}`
      s = mk(`s${ci}_${cj}`, ci * SITE_CELL + ox, cj * SITE_CELL + oz, r, type, nm)
    }
  }
  siteCache.set(key, s)
  return s
}

export const cellOf = (v: number) => Math.floor((v + SITE_CELL / 2) / SITE_CELL)

export function siteAt(x: number, z: number): Site | null {
  return siteForCell(cellOf(x), cellOf(z))
}
