// ───── шина событий движок ↔ логика ─────
export type H = (...a: any[]) => void

export const handlers: Record<string, H[]> = {}

export const bus = {
  on(e: string, h: H) {
    ;(handlers[e] ||= []).push(h)
    return () => {
      handlers[e] = handlers[e].filter((x) => x !== h)
    }
  },
  emit(e: string, ...a: any[]) {
    ;(handlers[e] || []).forEach((h) => h(...a))
  },
}
