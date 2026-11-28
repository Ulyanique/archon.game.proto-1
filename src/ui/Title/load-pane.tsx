import { engine } from '../../engine/engine'
import type { TitleViewState } from './useTitleController'

export function LoadPane({ ctx }: { ctx: TitleViewState }) {
  const { saves, back } = ctx
  return (
    <div className="panel p-5 w-[640px] max-h-[80vh] overflow-y-auto">
      <div className="flex justify-between items-center mb-3">
        <h2 className="panel-t">Загрузка</h2>
        <button className="btn" onClick={back}>
          ← Назад
        </button>
      </div>
      {saves.map((m) => (
        <div key={m.slot} className="flex items-center gap-3 border border-stone-800 p-2 mb-1">
          <div className="flex-1 text-sm">
            {m.slot === 'auto' ? 'Автосохранение' : m.slot}
            <div className="text-[11px] text-stone-400">
              {m.label} · {new Date(m.ts).toLocaleString('ru-RU')}
            </div>
          </div>
          <button className="btn good" onClick={() => engine.loadGame(m.slot)}>
            Загрузить
          </button>
        </div>
      ))}
    </div>
  )
}
