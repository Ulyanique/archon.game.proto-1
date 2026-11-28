import { engine } from '../../engine/engine'
import { useGame } from '../../game/store'

export function DeathUI() {
  const stats = useGame((s) => s.stats)
  return (
    <div className="fixed inset-0 bg-black/85 flex flex-col items-center justify-center pointer-events-auto text-center">
      <div className="text-5xl text-red-500 tracking-[.4em] mb-4 glitch">ВЫ ПОГИБЛИ</div>
      <div className="text-stone-400 text-sm mb-6 max-w-lg">
        Мир не заметил. Он продолжил считать. Побед: {stats.kills} · мирных решений: {stats.peaceful} · секретов: {stats.secrets}
      </div>
      <div className="flex gap-2">
        <button className="btn good" onClick={() => engine.loadGame('auto')}>
          Загрузить автосохранение
        </button>
        <button className="btn" onClick={() => engine.loadGame('slot1')}>
          Слот 1
        </button>
        <button className="btn" onClick={() => engine.quitToTitle()}>
          В главное меню
        </button>
      </div>
    </div>
  )
}
