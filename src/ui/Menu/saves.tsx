import { useEffect, useState } from 'react'
import { engine } from '../../engine/engine'
import { deleteSave, listSaves, type SaveMeta } from '../../engine/saves'
import { Title } from '../kit'

export function SavesPane({ pause }: { pause?: boolean }) {
  const [saves, setSaves] = useState<SaveMeta[]>([])
  const [busy, setBusy] = useState(false)
  const refresh = () => listSaves().then(setSaves)
  useEffect(() => {
    refresh()
  }, [])
  const slots = ['slot1', 'slot2', 'slot3']
  const names: Record<string, string> = { auto: 'Автосохранение', slot1: 'Слот 1', slot2: 'Слот 2', slot3: 'Слот 3' }
  return (
    <div className="max-w-3xl">
      <Title>Сохранения · IndexedDB · резервные копии · контрольные суммы</Title>
      {['auto', ...slots].map((slot) => {
        const m = saves.find((x) => x.slot === slot)
        return (
          <div key={slot} className="flex items-center gap-3 border border-stone-800 p-2 mb-1.5">
            <div className="w-36 text-sm">{names[slot]}</div>
            <div className="flex-1 text-xs text-stone-400">
              {m ? (
                <>
                  {m.label}
                  <div className="text-[10px] text-stone-600">
                    {new Date(m.ts).toLocaleString()}{' '}
                    {!m.ok && <span className="text-red-400">· повреждено (будет использована копия)</span>}
                  </div>
                </>
              ) : (
                'пусто'
              )}
            </div>
            {slot !== 'auto' && (
              <button
                className="btn good"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  await engine.saveGame(slot)
                  await refresh()
                  setBusy(false)
                }}
              >
                Сохранить
              </button>
            )}
            <button
              className="btn"
              disabled={!m || busy}
              onClick={async () => {
                setBusy(true)
                await engine.loadGame(slot)
                setBusy(false)
              }}
            >
              Загрузить
            </button>
            {slot !== 'auto' && (
              <button
                className="btn bad"
                disabled={!m}
                onClick={async () => {
                  await deleteSave(slot)
                  refresh()
                }}
              >
                ✕
              </button>
            )}
          </div>
        )
      })}
      <div className="mt-4 flex gap-2">
        {pause && (
          <button className="btn good" onClick={() => engine.resume()}>
            Продолжить
          </button>
        )}
        <button
          className="btn"
          onClick={() => {
            engine.saveGame('auto')
            engine.quitToTitle()
          }}
        >
          В главное меню
        </button>
      </div>
      <div className="text-[11px] text-stone-500 mt-4">
        Игра полностью работает локально, без серверного соединения. Облачная синхронизация (Supabase) — опциональный модуль и в этой версии
        отключена.
      </div>
    </div>
  )
}
