import { G } from '../../store'
import { SHOPS } from '../../story'

// ───── торговля ─────
export function shopStock(shopId: string): Record<string, number> {
  const s = G()
  const saved = s.flags['shop:' + shopId]
  if (saved) return saved
  const o: Record<string, number> = {}
  for (const [id, n] of SHOPS[shopId].stock) o[id] = n
  return o
}

export function scarcityFor(shopId: string, itemId: string): number {
  const res = SHOPS[shopId].res
  const key = Object.keys(res)
    .sort((a, b) => b.length - a.length)
    .find((k) => itemId.startsWith(k + '_'))
  const r = key ? res[key] : undefined
  return r ? (G().economy[r] ?? 0) : 0
}
