import { HARBORS } from '../../engine/harbor/layout'
import { useEffect, useRef } from 'react'
import { engine } from '../../engine/engine'
import { siteAt } from '../../engine/terrain'
import { questMarkers } from '../../game/logic'
import { useGame } from '../../game/store'

export function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null)
  const pose = useGame((s) => s.pose)
  const radar = useGame((s) => s.radar)
  const showMarkers = useGame((s) => s.settings.showMarkers)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const g = c.getContext('2d')!
    const S = c.width,
      R = S / 2
    g.clearRect(0, 0, S, S)
    g.save()
    g.beginPath()
    g.arc(R, R, R - 2, 0, 7)
    g.clip()
    g.fillStyle = 'rgba(6,10,8,.8)'
    g.fillRect(0, 0, S, S)
    g.strokeStyle = 'rgba(111,168,106,.25)'
    g.lineWidth = 1
    for (const r of [R * 0.33, R * 0.66, R - 3]) {
      g.beginPath()
      g.arc(R, R, r, 0, 7)
      g.stroke()
    }
    g.beginPath()
    g.moveTo(R, 0)
    g.lineTo(R, S)
    g.moveTo(0, R)
    g.lineTo(S, R)
    g.stroke()
    const sc = (R - 4) / 60
    const cy = Math.cos(pose.yaw),
      sy = Math.sin(pose.yaw)
    const toS = (dx: number, dz: number) => ({ x: R + (dx * cy - dz * sy) * sc, y: R - (-dx * sy - dz * cy) * sc })
    // периметр сайта
    const site = engine.sceneRuntime ? null : siteAt(pose.x, pose.z)
    if (site) {
      const p = toS(site.x - pose.x, site.z - pose.z)
      g.strokeStyle = 'rgba(217,150,43,.35)'
      g.beginPath()
      g.arc(p.x, p.y, site.r * sc, 0, 7)
      g.stroke()
    }
    if (showMarkers)
      for (const h of HARBORS) {
        if (Math.hypot(h.x + 14 - pose.x, h.z - pose.z) > 60) continue
        const p = toS(h.x + 14 - pose.x, h.z - pose.z)
        g.strokeStyle = '#8fc5cc'
        g.strokeRect(p.x - 4, p.y - 3, 8, 6)
      }
    for (const e of radar) {
      const p = toS(e.x, e.z)
      g.fillStyle = e.k === 2 ? '#ff4a3a' : e.k === 1 ? '#e0b030' : '#6fd08a'
      g.beginPath()
      g.arc(p.x, p.y, 3, 0, 7)
      g.fill()
    }
    if (showMarkers)
      for (const m of questMarkers()) {
        const dx = m.x - pose.x,
          dz = m.z - pose.z
        const d = Math.hypot(dx, dz)
        const k = d > 56 ? 56 / d : 1
        const p = toS(dx * k, dz * k)
        g.fillStyle = '#ffc040'
        g.save()
        g.translate(p.x, p.y)
        g.rotate(Math.PI / 4)
        g.fillRect(-3, -3, 6, 6)
        g.restore()
      }
    g.fillStyle = '#fff'
    g.beginPath()
    g.moveTo(R, R - 6)
    g.lineTo(R + 4, R + 4)
    g.lineTo(R - 4, R + 4)
    g.closePath()
    g.fill()
    g.restore()
    g.strokeStyle = 'rgba(217,150,43,.6)'
    g.lineWidth = 2
    g.beginPath()
    g.arc(R, R, R - 1, 0, 7)
    g.stroke()
  }, [pose, radar, showMarkers])
  return <canvas ref={ref} width={150} height={150} className="rounded-full" />
}
