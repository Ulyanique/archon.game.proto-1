import { useEffect, useRef, useState } from 'react'
import { engine } from '../../engine/engine'
import { usePhoto } from '../../engine/photo/state'
import { Slider } from '../Menu/controls'

/** Фоторежим: тянуть — смотреть, щелчок — резкость, клавиши — полёт. */
export function PhotoUI() {
  const state = usePhoto(), drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const [saved, setSaved] = useState('')
  useEffect(() => {
    if (!saved) return
    const timer = setTimeout(() => setSaved(''), 2500)
    return () => clearTimeout(timer)
  }, [saved])
  const shoot = () =>
    engine.photo.shoot((blob) => {
      if (!blob) return setSaved('Браузер не отдал кадр')
      const link = document.createElement('a'), url = URL.createObjectURL(blob)
      link.href = url
      link.download = `archon-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      setSaved(link.download)
    })
  const sharpOnly = !engine.worldPipeline?.composer
  return (
    <div className="fixed inset-0 pointer-events-auto" role="dialog" aria-label="Фоторежим">
      <div
        className="absolute inset-0 cursor-crosshair touch-none"
        aria-hidden="true"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { x: event.clientX, y: event.clientY, moved: false }
        }}
        onPointerMove={(event) => {
          const from = drag.current
          if (!from) return
          const dx = event.clientX - from.x, dy = event.clientY - from.y
          if (!from.moved && Math.hypot(dx, dy) < 4) return
          drag.current = { x: event.clientX, y: event.clientY, moved: true }
          engine.photo.look(dx, dy)
        }}
        onPointerUp={(event) => {
          const from = drag.current
          drag.current = null
          if (!from || from.moved) return
          if (state.clean) usePhoto.setState({ clean: false })
          else engine.photo.focusAt((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2)
        }}
        onPointerCancel={() => { drag.current = null }}
      />
      {!state.clean && (
        <div className="absolute left-4 bottom-4 w-[340px] max-w-[92vw] panel p-3">
          <Slider label="Обзор" value={state.fov} min={15} max={110} step={1} onChange={(fov) => usePhoto.setState({ fov })} fmt={(value) => `${value}°`} />
          <Slider label="Наклон" value={state.roll} min={-45} max={45} step={1} onChange={(roll) => usePhoto.setState({ roll })} fmt={(value) => `${value}°`} />
          {!sharpOnly && (
            <>
              <Slider label="Размытие" value={state.blur} min={0} max={1} step={0.05} onChange={(blur) => usePhoto.setState({ blur })} fmt={(value) => `${Math.round(value * 100)}%`} />
              <Slider label="Резкость на" value={state.focus} min={0.5} max={60} step={0.1} onChange={(focus) => usePhoto.setState({ focus })} fmt={(value) => `${value.toFixed(1)} м`} />
            </>
          )}
          <div className="flex gap-1.5 mt-2">
            <button className="btn good" onClick={shoot}>Снять</button>
            <button className="btn" onClick={() => usePhoto.setState({ clean: true })}>Скрыть панель</button>
            <button className="btn" onClick={() => engine.photo.stop()}>Выйти</button>
          </div>
          <div className="text-[11px] text-stone-500 mt-2">
            Тяните — осмотр, WASD — полёт, Q/E — ниже и выше, Shift — быстрее.{' '}
            {sharpOnly ? 'Размытие доступно со среднего качества графики.' : 'Щелчок наводит резкость.'}
          </div>
          <div className="text-[11px] text-amber-300 h-4" role="status">{saved && `Сохранено: ${saved}`}</div>
        </div>
      )}
    </div>
  )
}
