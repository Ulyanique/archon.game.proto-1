import { useEffect } from 'react'
import type { TitleHookBindings } from './bindings'
export function useAmbientAudio({ screen }: Pick<TitleHookBindings, 'screen'>) {
  useEffect(() => {
    if (screen !== 'title') return
    let on = false
    const arm = () => {
      if (on) return
      on = true
      import('../../../engine/audio')
        .then((m) => {
          m.audio.init()
          m.audio.titleAmbient(true)
        })
        .catch(() => {})
    }
    window.addEventListener('pointerdown', arm, { once: true })
    window.addEventListener('keydown', arm, { once: true })
    return () => {
      window.removeEventListener('pointerdown', arm)
      window.removeEventListener('keydown', arm)
    }
  }, [screen])
}
