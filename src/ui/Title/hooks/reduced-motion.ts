import { useEffect } from 'react'
import { engine } from '../../../engine/engine'
import type { TitleHookBindings } from './bindings'
export function useReducedMotion({ screen, titleReady }: Pick<TitleHookBindings, 'screen' | 'titleReady'>) {
  useEffect(() => {
    if (screen !== 'title' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => engine.titleBg?.setReducedMotion(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [screen, titleReady])
}
