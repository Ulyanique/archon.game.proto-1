import { questMarkers } from '../../game/logic'
import { useGame } from '../../game/store'

export function Compass() {
  const pose = useGame((s) => s.pose)
  const heading = -pose.yaw
  const ticks = []
  const W = 520,
    FOV = Math.PI * 0.9
  const norm = (a: number) => {
    while (a > Math.PI) a -= Math.PI * 2
    while (a < -Math.PI) a += Math.PI * 2
    return a
  }
  for (let d = 0; d < 360; d += 15) {
    const rel = norm((d * Math.PI) / 180 - heading)
    if (Math.abs(rel) > FOV / 2) continue
    const x = W / 2 + (rel / FOV) * W
    const lab = { 0: 'С', 90: 'В', 180: 'Ю', 270: 'З' }[d as 0]
    ticks.push(
      <div key={d} className="absolute top-0 text-center" style={{ left: x, transform: 'translateX(-50%)' }}>
        {lab ? (
          <span className="text-amber-300 text-xs font-bold">{lab}</span>
        ) : (
          <span className="text-stone-500 text-[9px]">{d % 45 === 0 ? d : '·'}</span>
        )}
      </div>,
    )
  }
  const marks = questMarkers().map((m, i) => {
    const b = Math.atan2(m.x - pose.x, -(m.z - pose.z))
    const rel = norm(b - heading)
    const x = W / 2 + (Math.max(-FOV / 2, Math.min(FOV / 2, rel)) / FOV) * W
    const dist = Math.round(Math.hypot(m.x - pose.x, m.z - pose.z))
    return (
      <div key={i} className="absolute top-4 text-[10px] text-center" style={{ left: x, transform: 'translateX(-50%)' }}>
        <div className="text-amber-400 leading-none">◆</div>
        <div className="text-amber-200/80 whitespace-nowrap">{dist} м</div>
      </div>
    )
  })
  return (
    <div
      className="relative h-10 overflow-hidden"
      style={{ width: W, maskImage: 'linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent)' }}
    >
      {ticks}
      {marks}
      <div className="absolute left-1/2 top-0 -translate-x-1/2 text-amber-400 text-[10px]">▼</div>
    </div>
  )
}
