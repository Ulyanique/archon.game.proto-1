import { hash2, mulberry, smooth } from '../noise'
import { cellOf, CHUNK, heightAt, radAt, SEED, siteAt, siteForCell } from '../terrain'
import { siteSpecsFor } from './catalog'
import { POLE_NEXT, poleBuckets, POLES } from './poles'
import { type Spec } from './types'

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
  const nRocks = 3 + Math.floor(r() * 6)
  for (let i = 0; i < nRocks; i++) {
    const x = x0 + r() * CHUNK,
      z = z0 + r() * CHUNK
    if (nearSite(x, z, 10) || Math.hypot(x - 0, z - 0) < 70) {
      r()
      r()
      continue
    }
    const rr = 0.8 + r() * r() * 3.5
    out.push({ id: `r${cx}_${cz}_${i}`, k: 'rock', x, y: heightAt(x, z) + rr * 0.2, z, r: rr, sq: 0.55 + r() * 0.6, seed: r() })
  }
  if (r() < 0.35) {
    const x = x0 + 8 + r() * (CHUNK - 16),
      z = z0 + 8 + r() * (CHUNK - 16)
    if (!nearSite(x, z, 14)) {
      const y = heightAt(x, z)
      const n = 2 + Math.floor(r() * 4)
      const rad = radAt(x, z) > 0.5
      for (let i = 0; i < n; i++)
        out.push({
          id: `p${cx}_${cz}_${i}`,
          k: 'prop',
          type: r() < 0.5 ? 'crate' : 'barrel',
          kind: rad ? 'rad' : 'rust',
          x: x + (r() - 0.5) * 3,
          y: y + 0.6 + i * 0.1,
          z: z + (r() - 0.5) * 3,
          size: 0.8 + r() * 0.4,
        })
      if (r() < 0.55)
        out.push({
          id: `c${cx}_${cz}`,
          k: 'container',
          x: x + 3,
          y,
          z: z + 1,
          ry: r() * 6,
          name: 'Брошенный ящик',
          loot: [
            [['f_ration', 'c_scrap', 'a_9mm', 'm_bandage', 'c_circuit', 'd_water'][Math.floor(r() * 6)], 1 + Math.floor(r() * 3)],
            [['c_chem', 'a_762', 'a_12g', 'c_powder'][Math.floor(r() * 4)], 2 + Math.floor(r() * 4)],
          ],
        })
      if (r() < 0.25)
        out.push({
          id: `pk${cx}_${cz}`,
          k: 'pickup',
          item: ['m_stim', 'e_battery', 'g_frag', 'a_cell', 't_lockpick'][Math.floor(r() * 5)],
          n: 1,
          x: x - 2,
          y: y + 0.3,
          z: z - 2,
        })
    }
  }
  if (r() < 0.15 + danger * 0.18 && dist > 200) {
    const x = x0 + 10 + r() * (CHUNK - 20),
      z = z0 + 10 + r() * (CHUNK - 20)
    if (!nearSite(x, z, 25)) {
      const roll = r()
      const type = roll < 0.4 ? 'hound' : roll < 0.7 ? 'raider' : roll < 0.9 ? 'sentry' : danger > 0.4 ? 'walker' : 'hound'
      out.push({ id: `e${cx}_${cz}`, k: 'enemy', type, x, y: heightAt(x, z), z, wander: true })
      if (type === 'hound' && r() < 0.5)
        out.push({ id: `e${cx}_${cz}b`, k: 'enemy', type, x: x + 3, y: heightAt(x + 3, z), z, wander: true })
    }
  }
  if (r() < 0.07) {
    // обломок стены / столб
    const x = x0 + r() * CHUNK,
      z = z0 + r() * CHUNK
    if (!nearSite(x, z, 14))
      out.push({
        id: `w${cx}_${cz}`,
        k: 'box',
        x,
        y: heightAt(x, z) + 1.4,
        z,
        sx: 6 + r() * 6,
        sy: 2.8,
        sz: 0.6,
        mat: 'concrete2',
        ry: r() * 6,
        solid: true,
      })
  }
  return out
}
