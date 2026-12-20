import { useEffect, useState } from 'react'
import { engine } from '../../../engine/engine'
import { useGame, type Settings } from '../../../game/store'
export function useSettingsController() {
  const st = useGame((s) => s.settings)

  const set = useGame((s) => s.set)

  const [rebind, setRebind] = useState<string | null>(null)

  const upd = (p: Partial<Settings>, applyQ = false) => {
    set({ settings: { ...st, ...p } })
    setTimeout(() => {
      import('../../../engine/audio').then((m) => m.audio.setVolumes(useGame.getState().settings))
      if (applyQ) engine.applyQuality()
    }, 0)
  }

  useEffect(() => {
    if (!rebind) return
    const h = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.code !== 'Escape') upd({ bindings: { ...st.bindings, [rebind]: e.code } })
      setRebind(null)
    }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  })
  return { st, set, rebind, setRebind, upd }
}
export type SettingsControllerState = ReturnType<typeof useSettingsController>
