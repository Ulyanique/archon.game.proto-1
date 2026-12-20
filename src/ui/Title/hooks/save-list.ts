import { useEffect } from 'react'
import { listSaves } from '../../../engine/saves'
import type { TitleHookBindings } from './bindings'
export function useSaveList({ screen, setMode, setSaves, setSel }: Pick<TitleHookBindings, 'screen' | 'setMode' | 'setSaves' | 'setSel'>) {
  useEffect(() => {
    if (screen !== 'title') return
    let active = true
    setMode('menu')
    setSel(0)
    listSaves()
      .then((all) => {
        if (active) setSaves(all.filter((s) => s.ok).sort((a, b) => b.ts - a.ts))
      })
      .catch(() => {
        if (active) setSaves([])
      })
    return () => {
      active = false
    }
  }, [screen])
}
