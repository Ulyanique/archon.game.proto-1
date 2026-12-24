import { useEffect, useRef, useState } from 'react'
import { engine } from '../../engine/engine'
import type { SaveMeta } from '../../engine/saves'
import { listSceneSaves } from '../../engine/saves/slots'
import { sceneSlotKey } from '../../engine/scene/save-state'
import { useGame } from '../../game/store'
import { useFocusTrap } from '../hooks/useFocusTrap'

export function DeathUI() {
  const stats = useGame((s) => s.stats)
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card)
  const restart = engine.restartScene
  const sceneDoc = engine.sceneRuntime?.document ?? null
  const [sceneSaves, setSceneSaves] = useState<SaveMeta[]>([])
  useEffect(() => {
    if (!restart || !sceneDoc || engine.embedded) return
    let active = true
    listSceneSaves(sceneDoc.id).then((list) => { if (active) setSceneSaves(list.filter((s) => s.ok)) }).catch(() => {})
    return () => { active = false }
  }, [restart, sceneDoc?.id])
  const hasSceneSlot = (slot: string) => (sceneDoc ? sceneSaves.some((s) => s.slot === sceneSlotKey(sceneDoc.id, slot)) : false)
  return (
    <div ref={card} className="fixed inset-0 bg-black/85 flex flex-col items-center justify-center pointer-events-auto text-center" role="dialog" aria-modal="true" aria-label="экран смерти">
      <div className="text-5xl text-red-500 tracking-[.4em] mb-4 glitch">ВЫ ПОГИБЛИ</div>
      <div className="text-stone-400 text-sm mb-6 max-w-lg">
        Мир не заметил. Он продолжил считать. Побед: {stats.kills} · мирных решений: {stats.peaceful} · секретов: {stats.secrets}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {restart ? (
          <>
            <button className="btn good" onClick={() => void restart().then(() => engine.lock())}>
              Начать сцену заново
            </button>
            {sceneDoc && !engine.embedded && hasSceneSlot('auto') && (
              <button className="btn" onClick={() => void engine.loadGame(sceneSlotKey(sceneDoc.id, 'auto')).then((ok) => ok && engine.lock())}>
                Автосохранение сцены
              </button>
            )}
            {sceneDoc && !engine.embedded && hasSceneSlot('slot1') && (
              <button className="btn" onClick={() => void engine.loadGame(sceneSlotKey(sceneDoc.id, 'slot1')).then((ok) => ok && engine.lock())}>
                Слот 1 сцены
              </button>
            )}
          </>
        ) : (
          <>
            <button className="btn good" onClick={() => engine.respawnAtHome()}>
              Очнуться дома
            </button>
            <button className="btn" onClick={() => engine.loadGame('auto')}>
              Загрузить автосохранение
            </button>
            <button className="btn" onClick={() => engine.loadGame('slot1')}>
              Слот 1
            </button>
          </>
        )}
        <button className="btn" onClick={() => engine.quitToTitle()}>
          {engine.embedded ? 'Вернуться в студию' : 'В главное меню'}
        </button>
      </div>
    </div>
  )
}
