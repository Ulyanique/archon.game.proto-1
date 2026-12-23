import { useEffect, useRef, useState } from 'react'
import { handleKey } from '../actions'
import { Thumbnails } from '../library/thumbnails'
import { setStudio, studio, useStudio } from '../state/store'
import { StudioViewport } from '../viewport'
import type { StageQuality } from '../viewport/stage'
import { acceptDrop } from './Library'
import { setLive, viewport } from './viewport-ref'

const quality = (): StageQuality => { const wanted = new URLSearchParams(location.search).get('quality'); if (wanted === 'low' || wanted === 'medium' || wanted === 'high') return wanted; return (navigator.hardwareConcurrency || 4) <= 4 ? 'medium' : 'high' }

export function Viewport() {
  const canvas = useRef<HTMLCanvasElement>(null), [error, setError] = useState<string | null>(null), status = useStudio((state) => state.status)
  useEffect(() => {
    let live: StudioViewport | null = null, thumbnails: Thumbnails | null = null
    try {
      live = new StudioViewport(canvas.current!, quality())
      thumbnails = new Thumbnails(live.stage.renderer, live.stage.baker)
      setLive({ viewport: live, thumbnails })
      if (import.meta.env.DEV) Object.assign(window, { __studio: { viewport: live, studio, setStudio } })
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    // Поля ввода гасят всплытие, поэтому общие сочетания ловятся раньше них: Ctrl+S сохраняет из любого места.
    const global = (event: KeyboardEvent) => {
      const command = (event.ctrlKey || event.metaKey) && !event.shiftKey && ['KeyS', 'KeyK'].includes(event.code)
      if (!command && !/^F\d+$/.test(event.code)) return
      if (studio().play === 'playing' && event.code !== 'F8') return
      // Незавершённый ввод сначала записывается в сцену, затем сцена — в файл.
      if (command) (document.activeElement as HTMLElement | null)?.blur?.()
      if (handleKey(event)) { event.preventDefault(); event.stopPropagation() }
    }
    const key = (event: KeyboardEvent) => {
      if (studio().play === 'playing') return
      const target = event.target as Element
      if (target.closest?.('input,textarea,select,[contenteditable]')) return
      if (studio().palette || studio().help) { if (event.code === 'Escape') setStudio({ palette: false, help: false }); return }
      if (viewport()?.navigating) return
      if (viewport()?.key(event)) return event.preventDefault()
      if (event.code === 'Escape') { const { tool, editing, elements, library } = studio(); event.preventDefault(); if (library) setStudio({ library: false }); else if (editing) setStudio(elements.length ? { elements: [] } : { editing: null }); else if (tool !== 'select') setStudio({ tool: 'select' }); else setStudio({ selection: [] }); return }
      // Пробел и Tab на сфокусированной кнопке не должны одновременно нажимать её и открывать панель.
      if (event.code === 'Space' && target.closest?.('button,a,[role="spinbutton"]')) (target as HTMLElement).blur?.()
      if (handleKey(event)) event.preventDefault()
    }
    window.addEventListener('keydown', global, true)
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', global, true); window.removeEventListener('keydown', key); setLive(null); thumbnails?.dispose(); live?.dispose() }
  }, [])
  return (
    <div className="st-view" onDragOver={(event) => { if (event.dataTransfer.types.includes('Files') || event.dataTransfer.types.includes('archon/library')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy' } }} onDrop={(event) => { event.preventDefault(); acceptDrop(event) }}>
      <canvas ref={canvas} aria-label="Сцена" />
      {error && <div className="st-fatal"><b>Графика не запустилась</b><p>{error}</p><p>Нужен браузер с WebGL 2 и включённым аппаратным ускорением.</p></div>}
      <output className="st-status">{status.objects} об. · {status.triangles > 9999 ? `${Math.round(status.triangles / 1000)} тыс.` : status.triangles} тр. · {status.calls} выз.</output>
    </div>
  )
}
