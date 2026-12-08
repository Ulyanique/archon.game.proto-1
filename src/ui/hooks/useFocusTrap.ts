import { useEffect, type RefObject } from 'react'

// Доступные для клавиатуры элементы. Модалка/меню должны удерживать фокус внутри
// себя, чтобы Tab не уходил на игровой слой и не терялся с экрана.
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Удерживает Tab (и Shift+Tab) внутри контейнера UI и при появлении панели
 * переводит фокус на первый доступный элемент (или на первый подходящий под
 * `initial`). Остальные клавиши пропускает дальше: их обрабатывают собственные
 * подписки окна (например, цифры в диалоге). */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active = true, initial?: string) {
  useEffect(() => {
    if (!active) return
    const el = ref.current
    if (!el) return
    const items = () => Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE))
    const first = (initial ? el.querySelector<HTMLElement>(initial) : undefined) ?? items()[0]
    if (first) first.focus()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const list = items()
      if (!list.length) return
      const head = list[0],
        tail = list[list.length - 1]
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault()
        tail.focus()
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault()
        head.focus()
      }
    }
    el.addEventListener('keydown', onKeyDown)
    return () => el.removeEventListener('keydown', onKeyDown)
  }, [ref, active, initial])
}
