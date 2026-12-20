import { useEffect } from 'react'
import type { TitleHookBindings } from './bindings'
export function useAmbientAudio({ screen }: Pick<TitleHookBindings, 'screen'>) {
  useEffect(() => {
    if (screen !== 'title') return
    let on = false
    const arm = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-no-game-audio]')) return
      if (on) return
      on = true
      window.removeEventListener('pointerdown', arm)
      window.removeEventListener('keydown', arm)
      import('../../../engine/audio')
        .then((m) => {
          m.audio.init()
          m.audio.titleAmbient(true)
        })
        .catch(() => {})
    }
    window.addEventListener('pointerdown', arm)
    window.addEventListener('keydown', arm)
    return () => {
      window.removeEventListener('pointerdown', arm)
      window.removeEventListener('keydown', arm)
    }
  }, [screen])
}
