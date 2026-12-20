import { questMarkers } from '../../../../game/logic'
import type { MapDrawContext } from '../render'
export function drawQuests(ctx: MapDrawContext) {
  const { g, toX, toY, showQuests } = ctx
  if (showQuests)
    for (const m of questMarkers()) {
      const px = toX(m.x),
        py = toY(m.z)
      g.fillStyle = '#ffd060'
      g.save()
      g.translate(px, py)
      g.rotate(Math.PI / 4)
      g.fillRect(-5, -5, 10, 10)
      g.restore()
      g.fillStyle = '#ffe9a0'
      g.fillText(m.title, px + 10, py - 8)
    }
}
