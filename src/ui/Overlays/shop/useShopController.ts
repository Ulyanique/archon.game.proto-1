import { useState } from 'react'
import { ITEMS } from '../../../game/data'
import { shopCash, shopPrice, shopStock } from '../../../game/logic'
import { useGame } from '../../../game/store'
import { SHOPS } from '../../../game/story'
export function useShopController() {
  const shop = useGame((s) => s.shop)!

  const s = useGame()

  const def = SHOPS[shop.id]

  const stock = shopStock(shop.id)

  const [onlyJunk, setOnlyJunk] = useState(false)

  const cash = shopCash(shop.id)

  const sellable = Object.keys(s.inventory).filter((i) => ITEMS[i] && !ITEMS[i].quest && ITEMS[i].value > 0 && s.inventory[i] > 0)

  // «мусор» — расходники, компоненты и еда, которые не надеты и не заряжены в слоты
  const isJunk = (i: string) =>
    !['weapon', 'armor', 'clothes'].includes(ITEMS[i].cat) && i !== s.equipped.weapon && i !== s.equipped.armor && !s.quick.includes(i)

  const my = sellable.filter((i) => !onlyJunk || isJunk(i))

  const junkValue = sellable.filter(isJunk).reduce((acc, i) => acc + shopPrice(shop.id, i, false) * s.inventory[i], 0)

  const scarce = Object.entries(s.economy).filter(([, v]) => Math.abs(v) > 0.08)
  return { shop, s, def, stock, onlyJunk, setOnlyJunk, cash, sellable, isJunk, my, junkValue, scarce }
}
export type ShopControllerState = ReturnType<typeof useShopController>
