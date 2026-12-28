import { useEffect, useRef } from 'react'
import { useGame } from '../game/store'
import { needsPointerCapture } from '../game/session'
import { engine } from '../engine/engine'

// Не подменяет успешный pointerlockchange: игра ждёт реального разрешения браузера.
export function PlayGate() {
  const show = useGame(needsPointerCapture)
  const card = useRef<HTMLElement>(null)
  useEffect(() => { if (show) card.current?.querySelector('button')?.focus() }, [show])
  if (!show) return null
  const scene = engine.sceneRuntime?.document.name
  return <div className="play-gate">
    <section ref={card} className="panel" role="dialog" aria-modal="true" aria-label="Вход в игру" onKeyDown={(e) => {
      // Не передавать Tab игровому хоткею быстрого меню; Enter остаётся нативным.
      if (e.key !== 'Escape') e.stopPropagation()
      if (e.key !== 'Tab') return
      const buttons = card.current?.querySelectorAll('button')
      if (!buttons?.length) return
      const first = buttons[0], last = buttons[buttons.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }}>
      <div className="creator-kicker">{scene ?? 'ПРИЁМНАЯ-9 / ПУТЬ НАЧИНАЕТСЯ'}</div>
      <h2>Мир подождёт, пока вы готовы.</h2>
      <p>Для обзора мышью нужно захватить курсор. Пока этого не произошло, мир стоит на паузе.</p>
      <button className="btn good" onClick={() => engine.lock()}>Начать управление</button>
      <p className="play-gate-help">Если браузер не разрешает захват, откройте игру в отдельной вкладке. Esc освобождает курсор и открывает паузу.</p>
      <button className="play-gate-back" onClick={() => engine.quitToTitle()}>{engine.embedded ? '← Вернуться в студию · F8' : '← Вернуться в меню'}</button>
    </section>
  </div>
}
