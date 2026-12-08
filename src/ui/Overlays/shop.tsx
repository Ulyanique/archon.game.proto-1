import { engine } from '../../engine/engine'
import { useRef } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { Header } from './shop/header'
import { Inventory } from './shop/inventory'
import { Stock } from './shop/stock'
import { useShopController } from './shop/useShopController'
export function ShopUI() {
  const ctx = useShopController()
  const { scarce } = ctx
  const card = useRef<HTMLDivElement>(null)
  useFocusTrap(card)
  return (
    <div ref={card} className="fixed inset-0 bg-black/80 flex items-center justify-center pointer-events-auto p-6" role="dialog" aria-modal="true" aria-label="магазин">
      <div className="panel w-full max-w-[1100px] h-[640px] flex flex-col p-4">
        <Header ctx={ctx} />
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
          <Stock ctx={ctx} />
          <Inventory ctx={ctx} />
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
