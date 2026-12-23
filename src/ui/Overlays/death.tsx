import { useRef } from 'react'
import { engine } from '../../engine/engine'
import { useGame } from '../../game/store'
import { useFocusTrap } from '../hooks/useFocusTrap'

export function DeathUI() {
  const stats = useGame((s) => s.stats)
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card)
  const restart = engine.restartScene
  return (
    <div ref={card} className="fixed inset-0 bg-black/85 flex flex-col items-center justify-center pointer-events-auto text-center" role="dialog" aria-modal="true" aria-label="экран смерти">
      <div className="text-5xl text-red-500 tracking-[.4em] mb-4 glitch">ВЫ ПОГИБЛИ</div>
      <div className="text-stone-400 text-sm mb-6 max-w-lg">
        Мир не заметил. Он продолжил считать. Побед: {stats.kills} · мирных решений: {stats.peaceful} · секретов: {stats.secrets}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {restart ? (
          <button className="btn good" onClick={() => void restart().then(() => engine.lock())}>
            Начать сцену заново
          </button>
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
