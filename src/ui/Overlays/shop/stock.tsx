import { ITEMS } from '../../../game/data'
import { buyItem, shopPrice } from '../../../game/logic'
import type { ShopControllerState } from './useShopController'
export function Stock({ ctx }: { ctx: ShopControllerState }) {
  const { shop, s, stock } = ctx
  return (
    <div className="overflow-y-auto">
      <div className="panel-t mb-1">Товары</div>
      {Object.entries(stock)
        .filter(([, n]) => n > 0)
        .map(([id, n]) => (
          <div key={id} className="row flex items-center gap-2 px-2 py-1 text-xs">
            <div className="flex-1">
              <div>
                {ITEMS[id].name} <span className="text-stone-500">×{n}</span>
              </div>
              <div className="text-[10px] text-stone-600">{ITEMS[id].desc.slice(0, 70)}</div>
            </div>
            <div className="text-amber-300 w-14 text-right">{shopPrice(shop.id, id, true)}</div>
            <button className="btn good" disabled={s.money < shopPrice(shop.id, id, true)} onClick={() => buyItem(shop.id, id, 1)}>
              Купить
            </button>
          </div>
        ))}
    </div>
  )
}
