import { useEffect, useRef } from 'react'
import { attachFrame, connectGame, gameUrl } from '../play/controller'
import { useStudio } from '../state/store'

/** Кадр с игрой. Прячется, а не удаляется: следующий запуск не ждёт загрузки движка. */
export function GameFrame() {
  const alive = useStudio((state) => state.gameFrame), play = useStudio((state) => state.play)
  useEffect(connectGame, [])
  if (!alive) return null
  return <iframe ref={attachFrame} className="st-game" data-on={play === 'playing'} src={gameUrl()} title="Игра" allow="autoplay; fullscreen; pointer-lock; gamepad" aria-hidden={play !== 'playing'} tabIndex={play === 'playing' ? 0 : -1} />
}
/** Настоящее меню игры, а не макет: показывает ровно то, что увидит игрок. */
export function MenuPreview() {
  const frame = useRef<HTMLIFrameElement>(null), project = useStudio((state) => state.project)
  useEffect(() => { const timer = setTimeout(() => frame.current?.contentWindow?.dispatchEvent(new Event('archon:project-changed')), 250); return () => clearTimeout(timer) }, [project])
  return <div className="st-menu-preview"><iframe ref={frame} src={new URL('../?menuPreview', window.location.href).href} title="Меню игры" tabIndex={-1} /></div>
}
