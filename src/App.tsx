import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { engine } from './engine/engine'
import { useGame } from './game/store'
import { Hud } from './ui/Hud'
import { Menu } from './ui/Menu'
import { Title } from './ui/Title'
import { PlayGate } from './ui/PlayGate'
import { DialogueUI, ShopUI, TerminalUI, PauseUI, DeathUI, JobsUI } from './ui/Overlays'

let started = false

export default function App() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  // Только сессионные поля: иначе весь App перерендерился бы на каждый тик
  // HUD (pose/radar/threat 10–20 Гц). Остальное дерево подписано само.
  const { screen, menu, dialogue, shop, terminal, jobsOpen, paused, gameOver } = useGame(
    useShallow((s) => ({
      screen: s.screen,
      menu: s.menu,
      dialogue: s.dialogue,
      shop: s.shop,
      terminal: s.terminal,
      jobsOpen: s.jobsOpen,
      paused: s.paused,
      gameOver: s.gameOver,
    })),
  )
  useEffect(() => {
    if (!ref.current || started) return
    started = true
    engine.init(ref.current).then(() => setReady(true)).catch((e) => { console.error(e); setErr(String(e?.message ?? e)) })
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {})
  }, [])
  const game = screen === 'game'
  return (
    <>
      <canvas id="game" ref={ref} />
      {game && <div className="vignette" />}
      {game && <Hud />}
      {game && menu && <Menu />}
      {game && dialogue && <DialogueUI />}
      {game && shop && <ShopUI />}
      {game && terminal && <TerminalUI />}
      {game && jobsOpen && <JobsUI />}
      {game && paused && !menu && !dialogue && !terminal && !shop && !gameOver && <PauseUI />}
      {game && gameOver && <DeathUI />}
      {game && <PlayGate />}
      <Title ready={ready} />
      {err && <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center text-center p-8"><div><div className="text-red-500 text-xl mb-2">Не удалось запустить движок</div><div className="text-stone-400 text-sm">{err}</div><div className="text-stone-500 text-xs mt-3">Проверьте поддержку WebGL2 и WebAssembly в браузере.</div></div></div>}
    </>
  )
}
