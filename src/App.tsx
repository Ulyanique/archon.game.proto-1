import { useEffect, useRef, useState } from 'react'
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
  const s = useGame()
  useEffect(() => {
    if (!ref.current || started) return
    started = true
    engine.init(ref.current).then(() => setReady(true)).catch((e) => { console.error(e); setErr(String(e?.message ?? e)) })
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {})
  }, [])
  const game = s.screen === 'game'
  return (
    <>
      <canvas id="game" ref={ref} />
      {game && <div className="vignette" />}
      {game && <Hud />}
      {game && s.menu && <Menu />}
      {game && s.dialogue && <DialogueUI />}
      {game && s.shop && <ShopUI />}
      {game && s.terminal && <TerminalUI />}
      {game && s.jobsOpen && <JobsUI />}
      {game && s.paused && !s.menu && !s.dialogue && !s.terminal && !s.shop && !s.gameOver && <PauseUI />}
      {game && s.gameOver && <DeathUI />}
      {game && <PlayGate />}
      <Title ready={ready} />
      {err && <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center text-center p-8"><div><div className="text-red-500 text-xl mb-2">Не удалось запустить движок</div><div className="text-stone-400 text-sm">{err}</div><div className="text-stone-500 text-xs mt-3">Проверьте поддержку WebGL2 и WebAssembly в браузере.</div></div></div>}
    </>
  )
}
