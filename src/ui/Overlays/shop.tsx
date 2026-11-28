import { useState } from 'react'
import { engine } from '../../engine/engine'
import { ITEMS } from '../../game/data'
import { buyItem, sellItem, shopCash, shopPrice, shopStock } from '../../game/logic'
import { useGame } from '../../game/store'
import { SHOPS } from '../../game/story'

// ───────────────────────── Магазин ─────────────────────────
export function ShopUI() {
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
  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center pointer-events-auto p-6">
      <div className="panel w-full max-w-[1100px] h-[640px] flex flex-col p-4">
        <div className="flex justify-between items-baseline mb-2">
          <div className="text-lg text-amber-300">{def.name}</div>
          <div className="flex gap-4 text-sm">
            <span className="text-amber-400">Ваши кредиты: {s.money}</span>
            <span className={cash <= 0 ? 'text-red-400' : cash < 100 ? 'text-amber-500' : 'text-stone-400'}>
              Касса: {cash === Infinity ? '∞' : cash} кр.
            </span>
          </div>
        </div>
        <div className="text-[11px] text-stone-500 mb-2">
          Цены зависят от дефицита, ваших навыков торговли и репутации. Касса торговца ограничивает, сколько он может выкупить; она
          пополняется от ваших покупок и растёт со временем.{' '}
          {scarce.length > 0 &&
            'Рынок: ' +
              scarce
                .map(
                  ([k, v]) =>
                    `${({ energy: 'энергия', food: 'еда', water: 'вода', metal: 'металл', electronics: 'электроника', medical: 'медицина' } as any)[k]} ${v > 0 ? '▲' : '▼'}`,
                )
                .join(' · ')}
        </div>
        <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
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
        </div>
        <div className="mt-2 text-right">
          <button className="btn" onClick={() => engine.closeUI()}>
            Закрыть (Esc)
          </button>
        </div>
      </div>
    </div>
  )
}
