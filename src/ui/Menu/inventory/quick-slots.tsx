import { ITEMS } from '../../../game/data'
import { LANTERN_ITEM } from '../../../game/lanterns'
import { assignQuick } from '../../../game/logic'
import type { InventoryViewState } from './useInventoryController'
export function QuickSlots({ ctx }: { ctx: InventoryViewState }) {
  const { s } = ctx
  return (
    <div className="mt-2">
      <div className="text-[10px] text-stone-500 mb-1">Быстрые слоты — перетащите предмет на слот (клавиши 1–8)</div>
      <div className="flex gap-1">
        {s.quick.map((qq, i) => (
          <div
            key={i}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const id = e.dataTransfer.getData('item')
              if (id && (ITEMS[id].cat === 'weapon' || ITEMS[id].cat === 'medicine' || ITEMS[id].use || id === LANTERN_ITEM)) assignQuick(i, id)
            }}
            onClick={() => qq && assignQuick(i, null)}
            title="Клик — очистить"
            className="w-24 h-9 border border-stone-700 text-[10px] px-1 flex items-center bg-black/40"
          >
            <span className="text-stone-600 mr-1">{i + 1}</span>
            <span className="truncate">{qq ? ITEMS[qq].name : '—'}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
