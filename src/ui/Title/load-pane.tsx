import type { SaveMeta } from '../../engine/saves'
import type { TitleViewState } from './useTitleController'

function saveTitle(m: SaveMeta): string {
  if (m.kind === 'scene') {
    const part = m.slot.split(':').pop() ?? m.slot
    const slotLabel = part === 'auto' ? 'Автосохранение' : part.startsWith('slot') ? `Слот ${part.slice(4)}` : part
    return `Сцена «${m.sceneName ?? m.sceneId}» · ${slotLabel}`
  }
  if (m.slot === 'auto') return 'Автосохранение · Открытый мир'
  if (m.slot.startsWith('slot')) return `Слот ${m.slot.slice(4)} · Открытый мир`
  return m.slot
}

export function LoadPane({ ctx }: { ctx: TitleViewState }) {
  const { saves, back, loadSave } = ctx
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
            <div className="flex items-center gap-2">
              <span>{saveTitle(m)}</span>
              {!m.ok && <span className="text-[10px] text-red-400">повреждено</span>}
            </div>
            <div className="text-[11px] text-stone-400">
              {m.label} · {new Date(m.ts).toLocaleString('ru-RU')}
            </div>
          </div>
          <button className="btn good" onClick={() => loadSave(m.slot)}>
            Загрузить
          </button>
        </div>
      ))}
    </div>
  )
}
