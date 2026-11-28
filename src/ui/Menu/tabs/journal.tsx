import { useGame } from '../../../game/store'
import { Title } from '../../kit'

export function JournalTab() {
  const log = useGame((s) => s.log)
  const flags = useGame((s) => s.flags)
  const evts = (flags.evt_log as { kind: string; x: number; z: number; h: number }[] | undefined) ?? []
  const nameOf: Record<string, string> = { caravan: 'Караван', anomaly: 'Аномалия', ambush: 'Засада', trader: 'Бродячий торговец' }
  return (
    <div className="h-full overflow-y-auto">
      <Title>Встречи в пустоши · {evts.length}</Title>
      {evts.length ? (
        [...evts].reverse().map((e, i) => (
          <div key={i} className="text-xs text-stone-300 border-l border-stone-700 pl-2 mb-1 flex gap-2">
            <span className="text-amber-500 w-32 shrink-0">{nameOf[e.kind] ?? e.kind}</span>
            <span className="text-stone-500">
              {String(Math.floor(e.h)).padStart(2, '0')}:{String(Math.round((e.h % 1) * 60)).padStart(2, '0')} · {e.x}, {e.z}
            </span>
          </div>
        ))
      ) : (
        <div className="text-xs text-stone-500 mb-3">Встреч пока не было. Уходите дальше от Приёмной-9 — на периферии мир живее.</div>
      )}
      <div className="mt-4">
        <Title>Журнал событий</Title>
        {[...log].reverse().map((l, i) => (
          <div key={i} className="text-xs text-stone-300 border-l border-stone-700 pl-2 mb-1">
            {l}
          </div>
        ))}
        {!log.length && <div className="text-xs text-stone-500">Пока тихо.</div>}
      </div>
    </div>
  )
}
