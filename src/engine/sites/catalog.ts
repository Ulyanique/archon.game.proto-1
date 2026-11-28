import { upgradeHub } from '../hub-upgrade'
import { hash2, mulberry } from '../noise'
import { CHUNK, SEED, type Site } from '../terrain'
import { buildArchive } from './archive'
import { B } from './builder'
import { buildHub } from './hub'
import { buildProc } from './procedural'
import { buildRaid } from './raid'
import { buildRelay } from './relay'
import { type Spec } from './types'

export const siteSpecCache = new Map<string, Map<string, Spec[]>>()

export function siteSpecsFor(site: Site): Map<string, Spec[]> {
  let m = siteSpecCache.get(site.id)
  if (m) return m
  const b = new B(site, mulberry(Math.floor(hash2(site.ci, site.cj, SEED + 7) * 1e9)))
  switch (site.type) {
    case 'hub':
      buildHub(b)
      b.specs = upgradeHub(b.specs, b.hubShells)
      break
    case 'archive':
      buildArchive(b)
      break
    case 'raidcamp':
      buildRaid(b)
      break
    case 'relay':
      buildRelay(b)
      break
    default:
      buildProc(b)
  }
  // «Хранитель» — мини-босс: только на самых дальних сайтах (800 м+), один на сайт
  const keeperDist = Math.hypot(site.x, site.z)
  // редкость мини-босса: 3% сайтов за 900 м, до 7% на дальних рубежах (>2,7 км)
  const keeperRoll = Math.floor(hash2(site.ci, site.cj, SEED + 31) * 1e9) % 100
  if (site.type !== 'hub' && keeperDist > 900 && keeperRoll < 3 + Math.min(4, Math.floor((keeperDist - 900) / 450))) {
    b.enemy('keeper', 6, -6, { guard: 'free' })
  }
  m = new Map()
  for (const sp of b.specs) {
    const k = Math.floor(sp.x / CHUNK) + ',' + Math.floor(sp.z / CHUNK)
    let a = m.get(k)
    if (!a) {
      a = []
      m.set(k, a)
    }
    a.push(sp)
  }
  siteSpecCache.set(site.id, m)
  return m
}
