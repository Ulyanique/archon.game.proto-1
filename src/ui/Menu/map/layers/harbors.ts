import { HARBORS } from '../../../../engine/harbor/layout'
import type { MapDrawContext } from '../render'
/** Discover a landing locally, or learn both locations from its actual notice board. */
export function drawHarbors({ g, s, toX, toY, kinds }: MapDrawContext) {
  if (!kinds.site) return
  for (const h of HARBORS) {
    if (!s.flags['coast:directions'] && !s.discovered.includes(`${Math.floor(h.x / 64)},${Math.floor(h.z / 64)}`)) continue
    const x = toX(h.x + 14),
      y = toY(h.z)
    g.fillStyle = '#8fc5cc'
    g.fillRect(x - 5, y - 3, 10, 6)
    g.strokeStyle = '#c8e3dc'
    g.beginPath()
    g.moveTo(x, y - 6)
    g.lineTo(x, y + 6)
    g.stroke()
    g.font = '11px monospace'
    g.fillText(h.name, x + 9, y + 4)
  }
}
