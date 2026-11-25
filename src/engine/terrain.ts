// Процедурный рельеф бесконечного мира: высота, радиация, сайты (поселения, бункеры, лагеря)
import { hubRelief } from './hub-layout'
import { fbm, hash2, ridged, smooth, mulberry } from './noise'
import { ARCH, RAID, RELAY } from '../game/story'

export const SEED = 7
export const CHUNK = 64
export const SITE_CELL = 384

export interface Site { id: string; ci: number; cj: number; x: number; z: number; r: number; type: string; name: string; y0: number }

const NAMES_A = ['Станция', 'Узел', 'Депо', 'Цех', 'Шлюз', 'Блок', 'Секция', 'Пункт', 'Склад', 'Терминал']
const NAMES_B = ['Нулевая', 'Тихая', 'Ржавая', 'Сорок Седьмая', 'Забытая', 'Зелёная', 'Северная', 'Девятая', 'Дальняя', 'Серая', 'Пятая', 'Угольная']

function baseTerrain(x: number, z: number): number {
  const hills = fbm(x * 0.0016 + 11, z * 0.0016 - 7, 4)
  const mount = smooth(0.12, 0.5, fbm(x * 0.0006 - 3, z * 0.0006 + 9, 2))
  const rid = ridged(x * 0.003, z * 0.003, 3)
  let h = hills * 15 + mount * (rid * 52 - 12) + fbm(x * 0.025, z * 0.025, 2) * 1.1
  h *= smooth(80, 320, Math.hypot(x, z))
  return h
}

const siteCache = new Map<string, Site | null>()
export function siteForCell(ci: number, cj: number): Site | null {
  const key = ci + ',' + cj
  const c = siteCache.get(key)
  if (c !== undefined) return c
  let s: Site | null = null
  const mk = (id: string, x: number, z: number, r: number, type: string, name: string): Site => ({ id, ci, cj, x, z, r, type, name, y0: baseTerrain(x, z) })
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
      const nm = type === 'hamlet' ? `Посёлок «${NAMES_B[Math.floor(rr() * NAMES_B.length)]}»` : `${NAMES_A[Math.floor(rr() * NAMES_A.length)]} ${NAMES_B[Math.floor(rr() * NAMES_B.length)]}`
      s = mk(`s${ci}_${cj}`, ci * SITE_CELL + ox, cj * SITE_CELL + oz, r, type, nm)
    }
  }
  siteCache.set(key, s)
  return s
}
export const cellOf = (v: number) => Math.floor((v + SITE_CELL / 2) / SITE_CELL)
export function siteAt(x: number, z: number): Site | null { return siteForCell(cellOf(x), cellOf(z)) }

export function heightAt(x: number, z: number): number {
  let h = baseTerrain(x, z)
  const s = siteAt(x, z)
  if (s) {
    const d = Math.hypot(x - s.x, z - s.z)
    const t = 1 - smooth(s.r, s.r + 55, d)
    if (t > 0) h = h + (s.y0 - h) * t
  }
  if (s?.type === 'hub') h += hubRelief(x, z)
  return h
}
export function radAt(x: number, z: number): number {
  const d = Math.hypot(x, z)
  const s = siteAt(x, z)
  let r = smooth(0.42, 0.68, fbm(x * 0.0011 + 50, z * 0.0011 + 20, 2)) * smooth(260, 520, d)
  if (s && Math.hypot(x - s.x, z - s.z) < s.r + 40) r *= 0.1
  return r
}

export function groundColor(x: number, z: number, h: number, slope: number, out: [number, number, number]) {
  const n = fbm(x * 0.03, z * 0.03, 2)
  const moss = smooth(0.1, 0.45, fbm(x * 0.007 + 3, z * 0.007 - 4, 3))
  const rad = radAt(x, z)
  let r = 0.46 + n * 0.08, g = 0.47 + n * 0.08, b = 0.45 + n * 0.07
  r += (0.38 - r) * moss * 0.8 - 0.0; g += (0.52 - g) * moss * 0.6; b += (0.34 - b) * moss * 0.7
  const hh = smooth(15, 55, h)
  r += (0.3 - r) * hh * 0.5; g += (0.3 - g) * hh * 0.5; b += (0.32 - b) * hh * 0.5
  const sl = smooth(0.35, 0.8, slope)
  r += (0.32 - r) * sl * 0.7; g += (0.3 - g) * sl * 0.7; b += (0.28 - b) * sl * 0.7
  r += (0.55 - r) * rad * 0.7; g += (0.78 - g) * rad * 0.7; b += (0.22 - b) * rad * 0.7
  const s = siteAt(x, z)
  if (s) { const d = Math.hypot(x - s.x, z - s.z); const t = 1 - smooth(s.r - 5, s.r + 45, d); r += (0.5 - r) * t * 0.5; g += (0.46 - g) * t * 0.5; b += (0.42 - b) * t * 0.5 }
  if (s?.type === 'hub') {
    const green = Math.min(.65, hubRelief(x, z) * 2 + (Math.abs(x) > 8 && Math.abs(z) > 24 ? .2 : .06))
    r += (.31 - r) * green; g += (.41 - g) * green; b += (.22 - b) * green
  }
  out[0] = r * 1.15; out[1] = g * 1.15; out[2] = b * 1.15
}

// ───── мега-структуры на горизонте ─────
export const MEGA_CELL = 900
export interface Mega { id: string; x: number; z: number; type: 'spire' | 'slab' | 'cooling'; seed: number; w: number; h: number }
export function megaForCell(i: number, j: number): Mega | null {
  if (hash2(i, j, SEED + 91) > 0.62) return null
  const x = i * MEGA_CELL + (hash2(i, j, SEED + 92) - 0.5) * 520
  const z = j * MEGA_CELL + (hash2(i, j, SEED + 93) - 0.5) * 520
  if (Math.hypot(x, z) < 520) return null
  for (const f of [ARCH, RAID, RELAY]) if (Math.hypot(x - f.x, z - f.z) < 330) return null
  const q = hash2(i, j, SEED + 94)
  const type = q < 0.4 ? 'spire' : q < 0.75 ? 'slab' : 'cooling'
  return { id: `m${i}_${j}`, x, z, type, seed: Math.floor(hash2(i, j, SEED + 95) * 1e9), w: 70 + hash2(i, j, 96) * 70, h: 260 + hash2(i, j, 97) * 380 }
}
