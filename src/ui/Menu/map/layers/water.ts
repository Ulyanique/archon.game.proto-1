import { RIVER_SOURCE, RIVER_MOUTH, riverZ, riverWidth } from '../../../../engine/geography/region'
import type { MapDrawContext } from '../render'

/** Thin rivers remain connected on the map even when they miss 64 m tile centres. */
export function drawWater({ g, s, toX, toY, view, W }: MapDrawContext) {
  if (view.x + W / 2 / view.zoom < RIVER_SOURCE) return
  const known = new Set(s.discovered),
    oldWidth = g.lineWidth
  let painted = false
  for (let x = RIVER_SOURCE; x < RIVER_MOUTH; x += 16) {
    const end = Math.min(RIVER_MOUTH, x + 16),
      z = riverZ(x),
      ez = riverZ(end),
      mid = (x + end) / 2,
      mz = (z + ez) / 2
    if (!known.has(Math.floor(mid / 64) + ',' + Math.floor(mz / 64))) continue
    g.strokeStyle = '#397980'
    g.lineWidth = Math.max(1, 2 * riverWidth(mid) * view.zoom)
    g.beginPath()
    g.moveTo(toX(x), toY(z))
    g.lineTo(toX(end), toY(ez))
    g.stroke()
    painted = true
  }
  if (painted) g.lineWidth = oldWidth
}
