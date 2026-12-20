// Системное предпочтение «меньше движения» (prefers-reduced-motion).
// Хранится здесь, а не в хранилище игры: движок читает его каждый кадр,
// не пересоздавая подписку на matchMedia.
let reduced = false

export const motionPrefs = {
  setReduced(v: boolean) {
    reduced = v
  },
  get reduced() {
    return reduced
  },
}

/** Подписка на смену системной настройки. Вызывать один раз при старте UI. */
export function watchReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  const sync = () => motionPrefs.setReduced(mq.matches)
  sync()
  mq.addEventListener('change', sync)
  return () => mq.removeEventListener('change', sync)
}
