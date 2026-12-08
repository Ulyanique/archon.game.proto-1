import type { GenerationContext } from './context'
export function buildSlab(ctx: GenerationContext) {
  const { m, r, sil, lit, bx } = ctx

  const L = m.w * 3.2
  bx(sil, 0, 60, 0, L, 120, 44)
  bx(sil, 0, 120 + m.h * 0.25, 0, L * 0.7, m.h * 0.5, 36)
  for (let i = -4; i <= 4; i++) {
    bx(sil, (i * L) / 9, 120 + m.h * 0.3, 24, 6, m.h * 0.55, 8)
    bx(lit, (i * L) / 9, 40 + r() * 80, 22.4, 2, 18, 0.8)
  }
  bx(sil, L * 0.6, 100, 0, 40, 200, 40)
  bx(lit, L * 0.6, 202, 0, 10, 4, 10)
}
