import { harborSpecs } from '../harbor/layout'
import { aboveMine, atMineEntrance } from '../subsurface/layout'
import { habitable } from '../geography/region'
import { roadAt } from '../roads/network'
import { hash2, mulberry, smooth } from '../noise'
import { cellOf, CHUNK, SEED, siteAt, siteForCell } from '../terrain'
import { siteSpecsFor } from './catalog'
import { POLE_NEXT, poleBuckets, POLES } from './poles'
import { type Spec } from './types'

import { scatterEncounters } from './chunk-parts/encounters'
import { scatterRocks } from './chunk-parts/rocks'
import { scatterRuins } from './chunk-parts/ruins'
import { scatterSalvage } from './chunk-parts/salvage'
import { scatterFlora, scatterLandmarks } from '../lands/place'
export function chunkSpecs(cx: number, cz: number): Spec[] {
  const out: Spec[] = []
  const x0 = cx * CHUNK,
    z0 = cz * CHUNK
  const mx = x0 + CHUNK / 2,
    mz = z0 + CHUNK / 2
  const site = siteForCell(cellOf(mx), cellOf(mz))
  const sm = site ? siteSpecsFor(site).get(cx + ',' + cz) : undefined
  if (sm) out.push(...sm)
  const pl = poleBuckets.get(cx + ',' + cz)
  if (pl)
    for (const p of pl) {
      const i = POLES.indexOf(p)
      out.push(p)
      const nx = POLE_NEXT[i + 1]
      if (nx) {
        const dx = nx.x - p.x,
          dz = nx.z - p.z,
          dy = nx.y - p.y
        const len = Math.hypot(dx, dy, dz)
        out.push({ id: 'wire' + i, k: 'wire', x: (p.x + nx.x) / 2, y: (p.y + nx.y) / 2 + 8.6, z: (p.z + nx.z) / 2, len, dx, dy, dz })
      }
    }
  // рассыпной декор (не внутри сайтов)
  const r = mulberry(Math.floor(hash2(cx, cz, SEED + 11) * 1e9))
  const dist = Math.hypot(mx, mz)
  const danger = smooth(150, 1800, dist)
  const nearSite = (x: number, z: number, pad: number) => {
    const s = siteAt(x, z)
    return !!s && Math.hypot(x - s.x, z - s.z) < s.r + pad
  }
  const context = { out, cx, cz, x0, z0, r, dist, danger, nearSite }
  scatterRocks(context)
  scatterSalvage(context)
  scatterEncounters(context)
  scatterRuins(context)
  // Новое идёт последним и со своими случайными числами: прежние предметы, их имена и сохранения не сдвигаются.
  scatterFlora(context)
  scatterLandmarks(context)
  return [
    ...out.filter(
      (s) =>
        !atMineEntrance(s.x, s.z, 5) &&
        !(['prop', 'container', 'pickup'].includes(s.k) && aboveMine(s.x, s.z, 15)) &&
        habitable(s.x, s.z, 3) &&
        (!/^(r-?\d+_|w-?\d+_|p-?\d+_|c-?\d+_|pk-?\d+_|fl-?\d+_)/.test(s.id) || !roadAt(s.x, s.z, 8)),
    ),
    ...harborSpecs(cx, cz),
  ]
}
