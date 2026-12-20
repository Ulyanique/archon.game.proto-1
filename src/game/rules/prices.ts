/** Цена: buying — игрок покупает */
export function priceOf(value: number, buying: boolean, barter: number, scarcity = 0, rep = 0, manip = false): number {
  const barterMod = 1 - Math.min(0.35, (barter / 100) * 0.35)
  const repMod = 1 - Math.max(-0.2, Math.min(0.2, rep / 500))
  // спред покупка/продажа: ×1,25 / ×0,45 при бартере 0, сходится к ×0,85 / ×0,64 при 100
  if (buying) return Math.max(1, Math.round(value * (1 + scarcity) * (1.15 * barterMod + 0.1) * repMod * (manip ? 0.95 : 1)))
  return Math.max(1, Math.round((value * (0.45 + (1 - barterMod) * 0.55) * (1 - scarcity * 0.2)) / repMod))
}
