import { useEffect } from 'react'
import { engine } from '../../../engine/engine'
import type { TitleHookBindings } from './bindings'
export function useBackdropView({ titleReady, mode }: Pick<TitleHookBindings, 'titleReady' | 'mode'>) {
  useEffect(() => {
    engine.titleBg?.setView(mode === 'create' ? 1 : mode === 'menu' ? 0 : 0.6)
  }, [mode, titleReady])
}
