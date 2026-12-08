import { ITEMS } from '../../data'
import { G, useGame } from '../../store'
import { bus } from '../bus'
import { addItem, carryMax, weightOf } from '../inventory'
import { setShopCash, shopCash } from './cash'
import { shopPrice } from './pricing'
import { shopStock } from './stock'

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
