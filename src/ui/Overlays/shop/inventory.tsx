import { ITEMS } from '../../../game/data'
import { sellItem, shopPrice } from '../../../game/logic'
import type { ShopControllerState } from './useShopController'
export function Inventory({ ctx }: { ctx: ShopControllerState }) {
  const { shop, s, onlyJunk, setOnlyJunk, cash, sellable, isJunk, my, junkValue } = ctx
  return (
    <div className="overflow-y-auto">
      <div className="panel-t mb-1 flex items-center justify-between">
        <span>Ваши вещи</span>
        <span className="flex gap-1">
          <button className={`btn text-[10px] ${onlyJunk ? 'good' : ''}`} onClick={() => setOnlyJunk((v) => !v)}>
            только мусор
          </button>
          <button
            className="btn text-[10px]"
            disabled={cash <= 0 || junkValue <= 0}
            onClick={() => {
              for (const i of sellable.filter(isJunk)) sellItem(shop.id, i, s.inventory[i])
            }}
          >
            продать мусор ({junkValue} кр.)
          </button>
        </span>
      </div>
      {my.map((id) => {
        const unit = shopPrice(shop.id, id, false)
        const have = s.inventory[id]
        return (
          <div key={id} className="row flex items-center gap-2 px-2 py-1 text-xs">
            <div className="flex-1 truncate">
              {ITEMS[id].name} <span className="text-stone-500">×{have}</span>
              {isJunk(id) && <span className="ml-1 text-[9px] text-stone-600">мусор</span>}
            </div>
            <div className="text-green-300 w-12 text-right">{unit}</div>
            <button className="btn" disabled={cash < unit} onClick={() => sellItem(shop.id, id, 1)}>
              1
            </button>
            <button className="btn" disabled={cash < unit} onClick={() => sellItem(shop.id, id, have)}>
              всё
            </button>
          </div>
        )
      })}
      {!my.length && <div className="text-[11px] text-stone-600 px-2 py-1">Нечего продавать{onlyJunk ? ' — мусора нет' : ''}.</div>}
    </div>
  )
}
