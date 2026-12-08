import { useEffect } from 'react'
import type { TitleHookBindings } from './bindings'
export function useDialogFocus({ screen, mode, setMode, dialog }: Pick<TitleHookBindings, 'screen' | 'mode' | 'setMode' | 'dialog'>) {
  useEffect(() => {
    if (mode === 'menu' || screen !== 'title') return
    const previous = document.activeElement as HTMLElement | null
    const el = dialog.current
    const focusable = () => [
      ...(el?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]') ?? []),
    ]
    ;(focusable()[0] ?? el)?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setMode('menu')
      }
      if (e.key === 'Tab') {
        const all = focusable(),
          first = all[0],
          last = all[all.length - 1]
        if (!first) {
          e.preventDefault()
          el?.focus()
        } else if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      previous?.focus()
    }
  }, [mode, screen])
}
