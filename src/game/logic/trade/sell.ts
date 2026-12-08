import { ITEMS } from '../../data'
import { G, useGame } from '../../store'
import { SHOPS } from '../../story'
import { bus } from '../bus'
import { count, hasItem, removeItem } from '../inventory'
import { setShopCash, shopCash } from './cash'
import { shopPrice } from './pricing'
import { shopStock } from './stock'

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
