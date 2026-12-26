import { useEffect, useState } from 'react'
import { engine } from '../../engine/engine'
import { deleteSave, listSaves, type SaveMeta } from '../../engine/saves'
import { listSceneSaves } from '../../engine/saves/slots'
import { sceneSlotKey } from '../../engine/scene/save-state'
import { useGame } from '../../game/store'
import { Title } from '../kit'
import { runWithLoadingTransition } from '../loading-transition'

export function SavesPane({ pause }: { pause?: boolean }) {
  const [saves, setSaves] = useState<SaveMeta[]>([])
  const [busy, setBusy] = useState(false)
  const bunkerMode = useGame((s) => s.flags.bunker_mode === true)
  const sceneRuntime = engine.sceneRuntime
  const embedded = engine.embedded
  const sceneDoc = sceneRuntime?.document ?? null
  const refresh = () => (sceneDoc && !embedded ? listSceneSaves(sceneDoc.id) : listSaves()).then(setSaves)
  useEffect(() => {
    refresh()
  }, [sceneDoc?.id, embedded])
  const slots = ['slot1', 'slot2', 'slot3']
  const names: Record<string, string> = { auto: 'Автосохранение', slot1: 'Слот 1', slot2: 'Слот 2', slot3: 'Слот 3' }
  return (
    <div className="max-w-3xl">
      <Title>
        {sceneDoc && !embedded
          ? `Сцена «${sceneDoc.name}» · IndexedDB · резервные копии`
          : 'Сохранения · IndexedDB · резервные копии · контрольные суммы'}
      </Title>
      {sceneDoc && embedded && (
        <div className="border border-amber-700/40 bg-amber-950/20 p-3 mb-4 text-xs text-amber-200">
          Режим предпросмотра студии F5. Слоты игры защищены — чтобы сохранить уровень для игры из главного меню, сохраните сцену в редакторе ARCHON.
        </div>
      )}
      {sceneDoc && !embedded && (
        <div className="text-xs text-stone-400 mb-3">
          Сохранения этой сцены хранятся отдельно от открытого мира — ваш прогресс в пустоши не будет затронут.
        </div>
      )}
      {bunkerMode && !sceneDoc && (
        <div className="flex items-center gap-4 border border-amber-700/40 bg-amber-950/20 p-3 mb-4">
          <div className="flex-1">
            <div className="text-sm text-amber-200">Выход из стартового бункера</div>
            <div className="text-xs text-stone-400 mt-1">Перейти на поверхность к южным воротам Приёмной-9. Персонаж и инвентарь сохранятся.</div>
          </div>
          <button className="btn good" onClick={() => void runWithLoadingTransition('Выход на поверхность', () => { engine.exitBunkerToSurface(); return engine.warmed })}>
            Выйти на поверхность
          </button>
        </div>
      )}
      {!(sceneDoc && embedded) && ['auto', ...slots].map((slot) => {
        const storageKey = sceneDoc ? sceneSlotKey(sceneDoc.id, slot) : slot
        const m = saves.find((x) => x.slot === storageKey)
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
                await engine.loadGame(storageKey)
                setBusy(false)
              }}
            >
              Загрузить
            </button>
            {slot !== 'auto' && (
              <button
                className="btn bad"
                disabled={!m || busy}
                onClick={async () => {
                  setBusy(true)
                  await deleteSave(storageKey)
                  await refresh()
                  setBusy(false)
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
          onClick={async () => {
            if (!(sceneDoc && embedded)) await engine.saveGame('auto')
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
