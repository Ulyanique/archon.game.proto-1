import { G, useGame } from '../../store'
import { SHOPS } from '../../story'

/** Касса торговца: сколько кредитов у него есть на выкуп. Тратится при продаже,
    пополняется долей от покупок игрока и медленно восстанавливается со временем. */
export function shopCash(shopId: string): number {
  const s = G()
  if (!s.settings.traderCash) return Infinity
  const saved = s.flags['cash:' + shopId]
  if (typeof saved === 'number') return saved
  const base = SHOPS[shopId]?.cash ?? 400
  // со временем касса растёт: +1 кредит за каждый игровой час с последнего визита
  const stamp = (s.flags['cash_t:' + shopId] as number) ?? 0
  const hours = Math.max(0, s.time - stamp)
  return Math.min(base, Math.round(base * 0.6 + hours * 12))
}

export function setShopCash(shopId: string, v: number) {
  useGame.setState((s) => ({ flags: { ...s.flags, ['cash:' + shopId]: Math.max(0, Math.round(v)), ['cash_t:' + shopId]: s.time } }))
}
