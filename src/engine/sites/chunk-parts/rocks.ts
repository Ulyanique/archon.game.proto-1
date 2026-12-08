import { CHUNK, heightAt } from '../../terrain'

import type { ScatterContext } from './context'

export function scatterRocks(context: ScatterContext) {
  const { out, cx, cz, x0, z0, r, nearSite } = context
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
}
