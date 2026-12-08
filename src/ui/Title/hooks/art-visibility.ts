import { useEffect } from 'react'
import { engine } from '../../../engine/engine'
import type { TitleHookBindings } from './bindings'
export function useArtVisibility({ screen, artReady }: Pick<TitleHookBindings, 'screen' | 'artReady'>) {
  useEffect(() => {
    engine.titleArtVisible = screen === 'title' && artReady
    return () => {
      engine.titleArtVisible = false
    }
  }, [screen, artReady])
}
