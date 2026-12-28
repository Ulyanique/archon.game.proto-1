import { hubBuildingFootprint } from '../../hub-layout'
import { allowsHubGrass } from '../../hub-ground-layout'
import { habitable, REGION_START } from '../../geography/region'
import { LANDS, landWeights } from '../../lands'
import { hash2, mulberry, noise2 } from '../../noise'
import { LANDMARK_CELL, landmarkFor } from '../../lands/place'
import { LANDMARKS, landmarkModel } from '../../landmarks/catalog'
import type { Solid } from '../../landmarks/types'
import { roadAt } from '../../roads/network'
import { atMineEntrance } from '../../subsurface/layout'
import { heightAt, siteAt } from '../../terrain'
import { CAPACITY, COVER_KINDS, DENSITY, GRASS_INK, PATCH, STONE_INK, type CoverKind } from './kinds'

export interface CoverItem { x: number; y: number; z: number; turn: number; size: number; flat: number; nx: number; nz: number; r: number; g: number; b: number }
export type CoverPatch = Record<CoverKind, CoverItem[]>
const GRID = 2, POINTS = PATCH / GRID + 1
/** Дороги и подъезды кончаются здесь; дальше их не нужно искать под каждым камнем. */
const ROAD_REACH = 430

/** Место занято дорогой, стройкой, водой или входом в шахту. */
function blocked(x: number, z: number) {
  const site = siteAt(x, z)
  if (site) {
    const d = Math.hypot(x - site.x, z - site.z)
    if (site.type === 'hub') { if (d < site.r + 6 && (hubBuildingFootprint(x, z, 1) || !allowsHubGrass(x, z) || Math.abs(Math.hypot(x, z) - site.r) < 1.2)) return true }
    else if (d < site.r + 3) return true
  }
  if (x * x + z * z < ROAD_REACH * ROAD_REACH && roadAt(x, z, 2.4)) return true
  return x > REGION_START && (!habitable(x, z, 0) || atMineEntrance(x, z, 6))
}

/** Ориентиры рядом с клеткой: под полом и в кузове трава не растёт. */
function floorsNear(x0: number, z0: number) {
  const near = (x: number, z: number, pad: number) => { const site = siteAt(x, z); return !!site && Math.hypot(x - site.x, z - site.z) < site.r + pad }
  const ci = Math.floor((x0 + PATCH / 2) / LANDMARK_CELL), cj = Math.floor((z0 + PATCH / 2) / LANDMARK_CELL), out: { x: number; z: number; ry: number; solids: readonly Solid[] }[] = []
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
    const spot = landmarkFor(i, j, near)
    if (spot && Math.hypot(spot.x - x0 - PATCH / 2, spot.z - z0 - PATCH / 2) < LANDMARKS[spot.kind].radius + PATCH) out.push({ ...spot, solids: landmarkModel(spot.kind, spot.variant).solids })
  }
  return out
}

/** Содержимое клетки: чистая функция места, одинаковая при каждом возвращении. */
export function coverPatch(ci: number, cj: number): CoverPatch {
  const out: CoverPatch = { grass: [], stone: [], scrub: [], twig: [] }, x0 = ci * PATCH, z0 = cj * PATCH
  const random = mulberry(Math.floor(hash2(ci, cj, 5501) * 1e9)), heights = new Float32Array(POINTS * POINTS)
  for (let j = 0; j < POINTS; j++) for (let i = 0; i < POINTS; i++) heights[j * POINTS + i] = heightAt(x0 + i * GRID, z0 + j * GRID)
  const floors = floorsNear(x0, z0)
  const covered = (x: number, z: number) => floors.some((floor) => {
    const c = Math.cos(floor.ry), s = Math.sin(floor.ry), dx = x - floor.x, dz = z - floor.z, lx = dx * c - dz * s, lz = dx * s + dz * c
    return floor.solids.some((one) => Math.abs(lx - one.x) < one.sx / 2 + 0.15 && Math.abs(lz - one.z) < one.sz / 2 + 0.15)
  })
  for (const kind of COVER_KINDS) {
    for (let i = 0; i < CAPACITY[kind]; i++) {
      const lx = random() * PATCH, lz = random() * PATCH, x = x0 + lx, z = z0 + lz, chance = random(), size = random(), turn = random() * Math.PI * 2, tone = random()
      const weights = landWeights(x, z)
      let density = 0
      for (const land of LANDS) density += weights[land] * DENSITY[land][kind]
      // Трава растёт куртинами, камни лежат россыпями: ровный посев читается как узор.
      if (kind === 'grass') density *= Math.max(0, Math.min(2, 0.7 + noise2(x * 0.045, z * 0.045) * 2.2 + noise2(x * 0.17 + 7, z * 0.17) * 1.1))
      if (kind === 'stone') density *= Math.max(0.12, Math.min(2.2, 0.8 + noise2(x * 0.08 + 31, z * 0.08) * 1.8))
      if (chance * CAPACITY[kind] > density || blocked(x, z) || (floors.length && covered(x, z))) continue
      // Те же треугольники, что у сетки чанка: предмет стоит ровно на видимой земле.
      const gx = Math.min(POINTS - 2, Math.floor(lx / GRID)), gz = Math.min(POINTS - 2, Math.floor(lz / GRID)), u = lx / GRID - gx, v = lz / GRID - gz
      const a = heights[gz * POINTS + gx]!, b = heights[gz * POINTS + gx + 1]!, c = heights[(gz + 1) * POINTS + gx]!, d = heights[(gz + 1) * POINTS + gx + 1]!
      const near = u + v <= 1, dx = (near ? b - a : d - c) / GRID, dz = (near ? c - a : d - b) / GRID, y = near ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)
      const steep = Math.hypot(dx, dz)
      if (steep > (kind === 'stone' ? 0.95 : 0.6)) continue
      const ink = [0, 0, 0], source = kind === 'stone' ? STONE_INK : GRASS_INK
      for (const land of LANDS) for (let axis = 0; axis < 3; axis++) ink[axis]! += weights[land] * source[land][axis]!
      const light = (kind === 'twig' ? 0.42 : kind === 'scrub' ? 0.62 : 1) * (0.72 + tone * 0.56), ash = kind === 'twig' || kind === 'scrub' ? weights.craters : 0
      const scale = kind === 'grass' ? 0.6 + size * 0.95 : kind === 'stone' ? 0.045 + size ** 4 * 0.3 : kind === 'scrub' ? 0.55 + size * 0.85 : 0.5 + size * 1.1
      out[kind].push({ x, y, z, turn, size: scale, flat: kind === 'stone' ? 0.55 + tone * 0.6 : 1, nx: -dx, nz: -dz, r: ink[0]! * light * (1 - ash * 0.75), g: ink[1]! * light * (1 - ash * 0.75), b: ink[2]! * light * (1 - ash * 0.7) })
    }
  }
  return out
}
