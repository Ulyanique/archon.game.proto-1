import { useRef } from 'react'
import { engine } from '../../engine/engine'
import { SystemTab } from '../Menu'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { PauseHelp } from './pause-help'

// ───────────────────────── Пауза и смерть ─────────────────────────
export function PauseUI() {
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card)
  return (
    <div ref={card} className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center pointer-events-auto p-6" role="dialog" aria-modal="true" aria-label="пауза">
      <div className="panel w-full max-w-[1100px] max-h-[760px] h-full p-5 flex flex-col">
        <div className="flex items-center gap-3 mb-3">
          <div className="text-2xl text-amber-300 tracking-[.3em]">ПАУЗА</div>
          <div className="flex-1" />
          <button className="btn good" onClick={() => engine.resume()}>
            Продолжить
          </button>
        </div>
        <PauseHelp />
        <div className="flex-1 overflow-hidden">
          <SystemTab pause />
        </div>
      </div>
    </div>
  )
}
