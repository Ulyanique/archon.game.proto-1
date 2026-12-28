import { REGION_START } from '../geography/region'
import { fbm, hash2, smooth } from '../noise'
import { LANDS, type Land, type LandWeights } from './types'

/** Провинции — ячейки вокруг разбросанных центров; граница изогнута шумом, поэтому сетки не видно. */
export const LAND_CELL = 760
const SEED = 4401, BLEND = 150, BEND = 190
/** Дороги и сюжетные места лежат ближе 420 м от базы: там рельеф остаётся прежним. */
export const LANDS_FROM = 430, LANDS_FULL = 640

interface Province { x: number; z: number; land: Land }
const provinces = new Map<string, Province>()
/** Соседние провинции не повторяют друг друга: номер идёт по решётке со сдвигом, случайна только доля. */
export function provinceAt(i: number, j: number): Province {
  const key = `${i},${j}`, known = provinces.get(key)
  if (known) return known
  const step = (((i * 2 + j * 3) % LANDS.length) + LANDS.length) % LANDS.length
  const province = {
    x: (i + 0.5 + (hash2(i, j, SEED) - 0.5) * 0.56) * LAND_CELL,
    z: (j + 0.5 + (hash2(i, j, SEED + 1) - 0.5) * 0.56) * LAND_CELL,
    land: LANDS[(step + (hash2(i, j, SEED + 2) > 0.8 ? 1 : 0)) % LANDS.length]!,
  }
  provinces.set(key, province)
  return province
}

const blank = (): LandWeights => ({ steppe: 0, mesa: 0, dunes: 0, craters: 0, salt: 0, deadwood: 0 })
/** Сила новых ландшафтов: ноль у базы и в восточном крае, где рельеф задан рекой и горами. */
export function landReach(x: number, z: number) {
  return x > REGION_START - 40 ? 0 : smooth(LANDS_FROM, LANDS_FULL, Math.hypot(x, z)) * (1 - smooth(REGION_START - 420, REGION_START - 60, x))
}

let lastX = NaN, lastZ = NaN, last = blank()
/** Веса ландшафтов. Высота, цвет и расстановка спрашивают одну и ту же точку подряд — ответ помним. */
export function landWeights(x: number, z: number): LandWeights {
  if (x === lastX && z === lastZ) return last
  const out = blank(), reach = landReach(x, z)
  if (reach > 0) {
    const wx = x + fbm(x * 0.0021 + 5, z * 0.0021 - 11, 3) * BEND, wz = z + fbm(x * 0.0021 - 17, z * 0.0021 + 23, 3) * BEND
    const ci = Math.floor(wx / LAND_CELL), cj = Math.floor(wz / LAND_CELL), near: { d: number; land: Land }[] = []
    let best = Infinity, sum = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const province = provinceAt(ci + i, cj + j), d = Math.hypot(wx - province.x, wz - province.z)
      near.push({ d, land: province.land })
      if (d < best) best = d
    }
    for (const { d, land } of near) {
      const t = 1 - (d - best) / BLEND
      if (t <= 0) continue
      const weight = t * t * (3 - 2 * t)
      out[land] += weight
      sum += weight
    }
    for (const land of LANDS) out[land] *= reach / sum
  }
  out.steppe += 1 - reach
  lastX = x; lastZ = z; last = out
  return out
}

/** Главный ландшафт точки: по нему выбираются предметы, звук и название местности. */
export function landAt(x: number, z: number): Land {
  const weights = landWeights(x, z)
  let best: Land = 'steppe'
  for (const land of LANDS) if (weights[land] > weights[best]) best = land
  return best
}
