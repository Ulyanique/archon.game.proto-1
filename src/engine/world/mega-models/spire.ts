import type { GenerationContext } from './context'
export function buildSpire(ctx: GenerationContext) {
  const { m, r, sil, lit, bx } = ctx

  let y = 0,
    w = m.w
  bx(sil, 0, 40, 0, w * 1.6, 80, w * 1.6)
  y = 80
  for (let i = 0; i < 7; i++) {
    const h = 40 + r() * (m.h / 6)
    bx(sil, 0, y + h / 2, 0, w, h, w)
    for (let k = 0; k < 4; k++)
      bx(
        lit,
        ((k < 2 ? 1 : 0) * (k % 2 ? 1 : -1) * w) / 2,
        y + h * (0.3 + r() * 0.4),
        ((k >= 2 ? 1 : 0) * (k % 2 ? 1 : -1) * w) / 2,
        k < 2 ? 1.2 : w * 0.7,
        3,
        k < 2 ? w * 0.7 : 1.2,
      )
    y += h
    w *= 0.78
  }
  bx(sil, 0, y + 60, 0, 3, 120, 3)
  bx(lit, 0, y + 124, 0, 6, 6, 6)
}
