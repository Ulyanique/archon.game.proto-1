import { activeFront, toFront } from '../../../../engine/weather/front'
import { cachesNear } from '../../../../engine/weather/caches'
import { WALL_BEND } from '../../../../engine/weather/wall'
import type { MapDrawContext } from '../render'

/** Полоса бури с направлением хода и открытые ею тайники рядом с игроком. */
export function drawStorm({ g, s, toX, toY, view, kinds }: MapDrawContext) {
  const front = activeFront(s.time)
  if (front) {
    const { lead } = toFront(front, s.time, front.x, front.z)
    const at = (along: number, across: number) => [toX(front.x + front.dirX * (lead + along) - front.dirZ * across), toY(front.z + front.dirZ * (lead + along) + front.dirX * across)] as const
    const paint = front.hot ? '150,170,70' : '200,146,82'
    const [hx, hy] = at(0, 0), [tx, ty] = at(-front.length, 0), fill = g.createLinearGradient(hx, hy, tx, ty)
    fill.addColorStop(0, `rgba(${paint},.5)`)
    fill.addColorStop(1, `rgba(${paint},.05)`)
    g.fillStyle = fill
    g.beginPath()
    // Края отстают от середины, как и у стены в мире.
    for (let i = -8; i <= 8; i++) { const u = i / 8; g.lineTo(...at(-u * u * front.width * WALL_BEND, u * front.width)) }
    for (let i = 8; i >= -8; i--) { const u = i / 8; g.lineTo(...at(-front.length - u * u * front.width * WALL_BEND, u * front.width)) }
    g.closePath()
    g.fill()
    g.strokeStyle = `rgba(${paint},.9)`
    g.lineWidth = 1.5
    g.beginPath()
    const [ax, ay] = at(420, 0), [lx, ly] = at(300, 70), [rx, ry] = at(300, -70)
    g.moveTo(...at(120, 0)); g.lineTo(ax, ay); g.moveTo(lx, ly); g.lineTo(ax, ay); g.lineTo(rx, ry)
    g.stroke()
    g.lineWidth = 1
    if (view.zoom > 0.04) { g.fillStyle = `rgba(${paint},1)`; g.font = '11px monospace'; g.fillText(front.hot ? 'Горячая буря' : 'Буря', hx + 8, hy - 8) }
  }
  if (!kinds.site) return
  g.fillStyle = '#e8c07a'
  for (const cache of cachesNear(s.time, s.pose.x, s.pose.z, 420)) {
    if (s.flags[`opened:${cache.id}`]) continue
    g.beginPath(); g.arc(toX(cache.x), toY(cache.z), 3, 0, 7); g.fill()
  }
}
