import { CHUNK, heightAt } from '../../terrain'

import type { ScatterContext } from './context'

export function scatterEncounters(context: ScatterContext) {
  const { out, cx, cz, x0, z0, r, dist, danger, nearSite } = context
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
}
