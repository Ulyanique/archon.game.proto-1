import { CHUNK, SITE_CELL, siteForCell } from '../../../../engine/terrain'
import { kindOf } from '../model'
import type { MapDrawContext } from '../render'
export function drawSites(ctx: MapDrawContext) {
  const { g, W, H, toX, toY, view, s, kinds } = ctx
  // сайты в открытых областях
  const ci0 = Math.floor((view.x - W / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL),
    ci1 = Math.floor((view.x + W / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL)
  const cj0 = Math.floor((view.z - H / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL),
    cj1 = Math.floor((view.z + H / 2 / view.zoom + SITE_CELL / 2) / SITE_CELL)
  g.font = '11px monospace'
  for (let j = cj0; j <= cj1; j++)
    for (let i = ci0; i <= ci1; i++) {
      const st = siteForCell(i, j)
      if (!st) continue
      if (!kinds[kindOf(st.type)]) continue
      const key = Math.floor(st.x / CHUNK) + ',' + Math.floor(st.z / CHUNK)
      if (!s.discovered.includes(key) && st.type !== 'hub') continue
      const px = toX(st.x),
        py = toY(st.z)
      g.strokeStyle = '#d9962b'
      g.fillStyle =
        st.type === 'hub'
          ? '#6fa86a'
          : st.type === 'archive'
            ? '#c0463a'
            : st.type === 'raidcamp' || st.type === 'camp'
              ? '#b8603a'
              : '#d9962b'
      g.beginPath()
      g.arc(px, py, st.type === 'hub' ? 7 : 5, 0, 7)
      g.fill()
      g.stroke()
      g.fillStyle = '#e8dcc0'
      g.fillText(st.name, px + 9, py + 4)
    }
}
