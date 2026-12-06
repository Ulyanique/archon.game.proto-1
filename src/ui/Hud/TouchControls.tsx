import { memo, useRef } from 'react'
import { X } from '../../engine/ctx'
import { engine } from '../../engine/engine'
import { Input } from '../../engine/player/input'
import { useGame } from '../../game/store'

const isTouchDevice = () =>
  typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)

export const TouchControls = memo(function TouchControls() {
  const locked = useGame((s) => s.locked)
  const paused = useGame((s) => s.paused)
  const menu = useGame((s) => s.menu)
  const stickRef = useRef<{ id: number; x0: number; y0: number } | null>(null)
  const lookRef = useRef<{ id: number; x0: number; y0: number } | null>(null)

  if (!isTouchDevice() || !locked || paused || menu) return null

  return (
    <div className="touch-controls" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 20 }}>
      {/* Кнопка меню для touch-устройств (замена Tab/Esc) */}
      <button
        className="btn"
        style={{ position: 'absolute', left: 16, top: 64, padding: '8px 12px', borderRadius: 8, opacity: 0.85, pointerEvents: 'auto' }}
        onTouchStart={(e) => {
          e.stopPropagation()
          engine.openTab('character')
        }}
      >
        Меню
      </button>

      {/* Левая зона: виртуальный стик движения */}
      <div
        style={{ position: 'absolute', left: 16, bottom: 96, width: 124, height: 124, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.28)', background: 'rgba(15,18,22,0.35)', pointerEvents: 'auto', touchAction: 'none' }}
        onTouchStart={(e) => {
          const t = e.changedTouches[0]
          stickRef.current = { id: t.identifier, x0: t.clientX, y0: t.clientY }
        }}
        onTouchMove={(e) => {
          const s = stickRef.current
          if (!s) return
          for (const t of Array.from(e.changedTouches)) {
            if (t.identifier !== s.id) continue
            const dx = Math.max(-44, Math.min(44, t.clientX - s.x0))
            const dy = Math.max(-44, Math.min(44, t.clientY - s.y0))
            Input.pad.mx = dx / 44
            Input.pad.mz = dy / 44
          }
        }}
        onTouchEnd={() => {
          stickRef.current = null
          Input.pad.mx = 0
          Input.pad.mz = 0
        }}
        onTouchCancel={() => {
          stickRef.current = null
          Input.pad.mx = 0
          Input.pad.mz = 0
        }}
      />

      {/* Правая зона: свайп-обзор */}
      <div
        style={{ position: 'absolute', right: 0, top: 64, width: '55%', height: '65%', pointerEvents: 'auto', touchAction: 'none' }}
        onTouchStart={(e) => {
          const t = e.changedTouches[0]
          lookRef.current = { id: t.identifier, x0: t.clientX, y0: t.clientY }
        }}
        onTouchMove={(e) => {
          const l = lookRef.current
          if (!l || !X.player) return
          for (const t of Array.from(e.changedTouches)) {
            if (t.identifier !== l.id) continue
            const dx = t.clientX - l.x0
            const dy = t.clientY - l.y0
            l.x0 = t.clientX
            l.y0 = t.clientY
            X.player.yaw -= dx * 0.0055
            X.player.pitch = Math.max(-1.45, Math.min(1.45, X.player.pitch - dy * 0.0045))
          }
        }}
        onTouchEnd={() => {
          lookRef.current = null
        }}
      />

      {/* Кнопки действий справа внизу */}
      <div style={{ position: 'absolute', right: 16, bottom: 96, display: 'flex', gap: 10, pointerEvents: 'auto' }}>
        <button
          className="btn"
          style={{ padding: '12px 14px', borderRadius: 999, opacity: 0.85 }}
          onTouchStart={(e) => {
            e.stopPropagation()
            engine.useAction()
          }}
        >
          E
        </button>
        <button
          className="btn"
          style={{ padding: '12px 14px', borderRadius: 999, opacity: 0.85 }}
          onTouchStart={(e) => {
            e.stopPropagation()
            Input.keys.add('Space')
          }}
          onTouchEnd={() => {
            Input.keys.delete('Space')
          }}
        >
          Прыжок
        </button>
        <button
          className="btn good"
          style={{ padding: '14px 18px', borderRadius: 999, opacity: 0.9 }}
          onTouchStart={(e) => {
            e.stopPropagation()
            Input.mouse.add(0)
          }}
          onTouchEnd={() => {
            Input.mouse.delete(0)
          }}
        >
          Огонь
        </button>
      </div>
    </div>
  )
})
