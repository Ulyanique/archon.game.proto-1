import { useEffect } from 'react'
import type { TitleHookBindings } from './bindings'
export function useMenuNavigation({
  screen,
  mode,
  sel,
  setSel,
  nav,
  rows,
}: Pick<TitleHookBindings, 'screen' | 'mode' | 'sel' | 'setSel' | 'nav' | 'rows'>) {
  useEffect(() => {
    if (mode !== 'menu' || screen !== 'title') return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
      const move = (index: number, step: number) => {
        for (let n = 0; n < rows.length; n++, index = (index + step + rows.length) % rows.length) {
          if (rows[index].need) {
            setSel(index)
            nav.current?.querySelectorAll<HTMLButtonElement>('button')[index]?.focus()
            break
          }
        }
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const step = e.key === 'ArrowDown' ? 1 : -1
        move((sel + step + rows.length) % rows.length, step)
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault()
        move(e.key === 'Home' ? 0 : rows.length - 1, e.key === 'Home' ? 1 : -1)
      } else if (e.key === 'Enter' && !nav.current?.contains(document.activeElement)) {
        if (rows[sel]?.need) {
          e.preventDefault()
          rows[sel].act()
        }
      } else {
        const i = rows.findIndex((r) => r.code === e.code)
        if (i >= 0 && rows[i].need) {
          e.preventDefault()
          setSel(i)
          rows[i].act()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, screen, rows, sel])
}
