import type { MapDrawContext } from '../render'
export function drawPlayer(ctx: MapDrawContext) {
  const { g, toX, toY, s } = ctx
  const ppx = toX(s.pose.x),
    ppy = toY(s.pose.z)
  g.save()
  g.translate(ppx, ppy)
  g.rotate(-s.pose.yaw + Math.PI)
  g.fillStyle = '#fff'
  g.beginPath()
  g.moveTo(0, 9)
  g.lineTo(6, -6)
  g.lineTo(-6, -6)
  g.closePath()
  g.fill()
  g.restore()
}
