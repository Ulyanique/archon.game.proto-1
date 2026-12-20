import { CHUNK } from '../../../../engine/terrain'
import { chunkColor } from '../model'
import type { MapDrawContext } from '../render'
export function drawTerrain(ctx: MapDrawContext) {
  const { g, W, H, toX, toY, view, s } = ctx
  const sz = CHUNK * view.zoom
  for (const k of s.discovered) {
    const [cx, cz] = k.split(',').map(Number)
    const px = toX(cx * CHUNK),
      py = toY(cz * CHUNK)
    if (px < -sz || py < -sz || px > W || py > H) continue
    g.fillStyle = chunkColor(cx, cz)
    g.fillRect(px, py, sz + 0.6, sz + 0.6)
  }
  g.strokeStyle = 'rgba(217,150,43,.07)'
  g.lineWidth = 1
  for (let x = Math.floor((view.x - W / 2 / view.zoom) / 256) * 256; x < view.x + W / 2 / view.zoom; x += 256) {
    g.beginPath()
    g.moveTo(toX(x), 0)
    g.lineTo(toX(x), H)
    g.stroke()
  }
  for (let z = Math.floor((view.z - H / 2 / view.zoom) / 256) * 256; z < view.z + H / 2 / view.zoom; z += 256) {
    g.beginPath()
    g.moveTo(0, toY(z))
    g.lineTo(W, toY(z))
    g.stroke()
  }
}
