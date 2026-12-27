import { engine } from '../../../engine/engine'
import { teleportPoints, type TeleportPoint } from '../../../engine/debug/teleport-points'
import { Title } from '../../kit'

/** Отладочный телепорт: переносит игрока к значимому месту. В релизной сборке вкладки нет. */
export function DebugTab() {
  const points = teleportPoints()
  const groups = ['суша', 'вода', 'транспорт'] as const
  const go = (p: TeleportPoint) => {
    engine.closeUI()
    engine.reset({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: 0 }, {})
  }
  return (
    <div className="h-full overflow-y-auto">
      <Title>Телепорт (dev)</Title>
      <p className="text-xs text-stone-500 mb-3">Только для отладки. Перенос сбрасывает текущую сцену к точке, транспорт не сохраняется.</p>
      {groups.map((group) => (
        <div key={group} className="mb-4">
          <div className="text-[11px] tracking-widest uppercase text-amber-400 mb-1">{group}</div>
          <div className="grid grid-cols-2 gap-2">
            {points.filter((p) => p.group === group).map((p) => (
              <button key={p.id} type="button" className="row text-left p-2 text-sm cursor-pointer" onClick={() => go(p)}>
                <div className="text-stone-200">{p.name}</div>
                <div className="text-xs text-stone-500">x {Math.round(p.x)} · z {Math.round(p.z)} · y {p.y.toFixed(1)}</div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
