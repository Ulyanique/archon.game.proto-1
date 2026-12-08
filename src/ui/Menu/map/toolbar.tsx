import { Title } from '../../kit'
import { MAP_KINDS } from './model'
import type { MapControllerState } from './useMapController'
export function Toolbar({ ctx }: { ctx: MapControllerState }) {
  const { s, view, setView, kinds, setKinds, showQuests, setShowQuests } = ctx
  return (
    <div className="flex justify-between items-center mb-2">
      <Title>Карта мира · бесконечна · исследовано {s.discovered.length} секторов</Title>
      <div className="flex gap-1 items-center">
        {MAP_KINDS.map((k) => (
          <button
            key={k.id}
            className={`btn text-[10px] ${kinds[k.id] ? 'border-amber-500' : 'opacity-40'}`}
            onClick={() => setKinds((m) => ({ ...m, [k.id]: !m[k.id] }))}
          >
            <span className="inline-block w-2 h-2 mr-1 align-middle" style={{ background: k.color }} />
            {k.name}
          </button>
        ))}
        <button className={`btn text-[10px] ${showQuests ? 'border-amber-500' : 'opacity-40'}`} onClick={() => setShowQuests((v) => !v)}>
          ◆ Задания
        </button>
        <button className="btn" onClick={() => setView({ x: s.pose.x, z: s.pose.z, zoom: view.zoom })}>
          ◎ Я
        </button>
        <button className="btn" onClick={() => setView({ ...view, zoom: Math.min(2, view.zoom * 1.4) })}>
          +
        </button>
        <button className="btn" onClick={() => setView({ ...view, zoom: Math.max(0.08, view.zoom / 1.4) })}>
          −
        </button>
      </div>
    </div>
  )
}
