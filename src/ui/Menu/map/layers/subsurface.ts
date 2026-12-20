import { MINE } from '../../../../engine/subsurface/layout'
import type { MapDrawContext } from '../render'
/** Only the discovered surface entrance, never x/z lines pretending to be a multi-level plan. */
export function drawSubsurface({ g, s, toX, toY }: MapDrawContext) {
  const key = `${Math.floor(MINE.x / 64)},${Math.floor(MINE.z / 64)}`
  if (!s.discovered.includes(key)) return
  const x = toX(MINE.x),
    y = toY(MINE.z)
  g.strokeStyle = '#b4a18a'
  g.fillStyle = '#171513'
  g.lineWidth = 2
  g.beginPath()
  g.arc(x, y, 6, Math.PI, 0)
  g.lineTo(x + 6, y + 4)
  g.lineTo(x - 6, y + 4)
  g.closePath()
  g.fill()
  g.stroke()
  g.font = '11px monospace'
  g.fillStyle = '#e8dcc0'
  g.fillText('Карбонатная штольня · уклон −150 м', x + 10, y + 4)
  g.lineWidth = 1
}
