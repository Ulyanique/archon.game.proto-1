import { CHUNK, heightAt, radAt } from '../../terrain'

import type { ScatterContext } from './context'

export function scatterSalvage(context: ScatterContext) {
  const { out, cx, cz, x0, z0, r, nearSite } = context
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
}
