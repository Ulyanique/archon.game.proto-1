import { CHUNK, heightAt } from '../../terrain'

import type { ScatterContext } from './context'

export function scatterRuins(context: ScatterContext) {
  const { out, cx, cz, x0, z0, r, nearSite } = context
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
}
