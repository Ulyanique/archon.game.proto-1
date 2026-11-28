import { ITEMS } from '../data'
import { priceOf } from '../rules'
import { G, useGame } from '../store'
import { SHOPS } from '../story'
import { bus } from './bus'
import { addItem, carryMax, count, hasItem, removeItem, weightOf } from './inventory'
import { hasPerk } from './progression'
import { skillNow } from './skills'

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

/** Фракция владельца лавки — её репутация влияет на цены */
export const SHOP_FACTION: Record<string, string> = { oskar: 'settlers', mama: 'settlers' }

export function shopPrice(shopId: string, itemId: string, buying: boolean) {
  const s = G()
  const fac = SHOP_FACTION[shopId] ?? 'settlers'
  return priceOf(ITEMS[itemId].value, buying, skillNow('barter'), scarcityFor(shopId, itemId), s.rep[fac] ?? 0, hasPerk('manipulator'))
}

export function buyItem(shopId: string, itemId: string, n = 1) {
  const st = shopStock(shopId)
  const have = st[itemId] ?? 0
  n = Math.min(n, have)
  if (n < 1) return
  const price = shopPrice(shopId, itemId, true) * n
  const s = G()
  if (s.money < price) {
    s.note('Не хватает кредитов', 'bad')
    return
  }
  if (weightOf() + ITEMS[itemId].weight * n > carryMax() + 20) {
    s.note('Слишком тяжело', 'bad')
    return
  }
  useGame.setState({ money: s.money - price, flags: { ...s.flags, ['shop:' + shopId]: { ...st, [itemId]: have - n } } })
  if (s.settings.traderCash) setShopCash(shopId, shopCash(shopId) + price)
  addItem(itemId, n)
  bus.emit('sfx', 'coin')
}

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

export function sellItem(shopId: string, itemId: string, n = 1) {
  n = Math.min(n, count(itemId))
  if (n < 1) return
  if (ITEMS[itemId].quest || ITEMS[itemId].value <= 0) {
    G().note('Торговцу это не интересно', 'warn')
    return
  }
  const s = G()
  const unit = shopPrice(shopId, itemId, false)
  const cash = shopCash(shopId)
  if (cash <= 0) {
    s.note(`${SHOPS[shopId].name}: «Кредитов нет, приходите позже»`, 'warn')
    return
  }
  // если в кассе меньше, чем стоит партия — продаём столько, сколько он может оплатить
  const afford = Math.min(n, Math.floor(cash / unit))
  if (afford < 1) {
    s.note(`В кассе торговца только ${cash} кр. — столько не хватит`, 'warn')
    return
  }
  const price = unit * afford
  const st = shopStock(shopId)
  removeItem(itemId, afford)
  setShopCash(shopId, cash - price)
  if (s.equipped.weapon === itemId && !hasItem(itemId)) useGame.setState({ equipped: { ...s.equipped, weapon: 'fists' } })
  useGame.setState({
    money: G().money + price,
    flags: { ...G().flags, ['shop:' + shopId]: { ...st, [itemId]: (st[itemId] ?? 0) + afford } },
  })
  if (afford < n) s.note(`Продано ${afford} из ${n}: в кассе не хватило кредитов`, 'warn')
  bus.emit('sfx', 'coin')
}
