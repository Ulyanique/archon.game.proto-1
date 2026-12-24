import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { GraphEditor } from '../graph/GraphEditor'
import { startSession } from '../state/session'
import { useStudio } from '../state/store'
import { GameFrame, MenuPreview } from './GameFrame'
import { Library } from './Library'
import { MenuPanel } from './MenuPanel'
import { ObjectPanel } from './ObjectPanel'
import { Outliner } from './Outliner'
import { Help, Palette } from './Palette'
import { Toolbar } from './Toolbar'
import { TopBar } from './TopBar'
import { Viewport } from './Viewport'
import { WorldPanel } from './WorldPanel'

/** Высота нижней панели запоминается: узлам нужно больше места, чем библиотеке. */
function Drawer({ children }: { children: React.ReactNode }) {
  const [height, setHeight] = useState(() => Number(localStorage.getItem('archon.studio.drawer')) || 340), drag = useRef<{ y: number; height: number } | null>(null)
  return <div className="st-drawer" style={{ height: `min(${height}px, 78%)` }}><div className="st-drawer-edge" role="separator" aria-orientation="horizontal" onPointerDown={(event) => { drag.current = { y: event.clientY, height }; event.currentTarget.setPointerCapture(event.pointerId) }} onPointerMove={(event) => { if (drag.current) setHeight(Math.max(160, Math.min(window.innerHeight - 140, drag.current.height + drag.current.y - event.clientY))) }} onPointerUp={() => { drag.current = null; try { localStorage.setItem('archon.studio.drawer', String(height)) } catch { /* размер панели не критичен */ } }} />{children}</div>
}
export function App() {
  const { panel, library, graph, play, toasts, ready } = useStudio(useShallow((state) => ({ panel: state.panel, library: state.library, graph: state.graph, play: state.play, toasts: state.toasts, ready: !!state.document })))
  useEffect(() => { let stop: (() => void) | null = null, closed = false; void startSession().then((clean) => { if (closed) clean(); else stop = clean }); return () => { closed = true; stop?.() } }, [])
  return (
    <div className="st-app" data-playing={play === 'playing'} data-trace={graph?.type === 'logic'}>
      <TopBar />
      <Outliner />
      <main className="st-center">
        <div className="st-stage"><Viewport />{panel === 'menu' ? <MenuPreview /> : <Toolbar />}{!ready && <div className="st-fatal"><p>Открываю проект…</p></div>}<GameFrame /></div>
        {graph ? <Drawer><GraphEditor target={graph} /></Drawer> : library ? <Drawer><Library /></Drawer> : null}
      </main>
      <aside className="st-panel" aria-label="Свойства">{ready && (panel === 'object' ? <ObjectPanel /> : panel === 'world' ? <WorldPanel /> : <MenuPanel />)}</aside>
      <Palette /><Help />
      <div className="st-toasts" role="status">{toasts.map((item) => <p key={item.id} data-tone={item.tone}>{item.text}</p>)}</div>
    </div>
  )
}
