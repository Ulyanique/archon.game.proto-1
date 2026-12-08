import { roadNetwork } from '../../../../engine/roads/network'
import { CHUNK } from '../../../../engine/terrain'
import type { MapDrawContext } from '../render'
export function drawRoads({ g, s, toX, toY, view }: MapDrawContext) {
  const known = new Set(s.discovered)
  g.lineWidth = Math.max(1.2, 6 * view.zoom)
  for (const route of roadNetwork())
    for (const segment of route.segments) {
      const { a, b, kind } = segment
      if (!known.has(Math.floor((a.x + b.x) / 2 / CHUNK) + ',' + Math.floor((a.z + b.z) / 2 / CHUNK))) continue
      g.strokeStyle = kind === 'bridge' ? '#a5bac0' : kind === 'tunnel' ? '#8b7ca1' : '#9c967f'
      g.beginPath()
      g.moveTo(toX(a.x), toY(a.z))
      g.lineTo(toX(b.x), toY(b.z))
      g.stroke()
    }
  g.lineWidth = 1
}
