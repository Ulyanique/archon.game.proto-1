import { ITEMS } from '../../data'
import { priceOf } from '../../rules'
import { G } from '../../store'
import { hasPerk } from '../progression'
import { skillNow } from '../skills'
import { scarcityFor } from './stock'

/** Фракция владельца лавки — её репутация влияет на цены */
export const SHOP_FACTION: Record<string, string> = { oskar: 'settlers', mama: 'settlers' }

export function shopPrice(shopId: string, itemId: string, buying: boolean) {
  const s = G()
  const fac = SHOP_FACTION[shopId] ?? 'settlers'
  return priceOf(ITEMS[itemId].value, buying, skillNow('barter'), scarcityFor(shopId, itemId), s.rep[fac] ?? 0, hasPerk('manipulator'))
}
