import { ITEMS } from '../../../game/data'
import { useItem } from '../../../game/logic'
import type { InventoryViewState } from './useInventoryController'
export function ItemList({ ctx }: { ctx: InventoryViewState }) {
  const { s, view, sel, setSel, ids } = ctx
  return (
    <div className={`flex-1 overflow-y-auto min-h-0 ${view === 'grid' ? 'grid grid-cols-6 gap-2 content-start' : ''}`}>
      {ids.map((id) => {
        const i = ITEMS[id]
        const eq = s.equipped.weapon === id || s.equipped.armor === id
        return view === 'list' ? (
          <div
            key={id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('item', id)}
            onClick={() => setSel(id)}
            onDoubleClick={() => useItem(id)}
            className={`row px-2 py-1 text-xs flex items-center gap-2 cursor-pointer ${sel === id ? 'sel' : ''}`}
          >
            <span className="flex-1 truncate">
              {eq && <span className="text-amber-400">[E] </span>}
              {i.name}
            </span>
            <span className="text-stone-500 w-10 text-right">×{s.inventory[id]}</span>
            <span className="text-stone-500 w-14 text-right">{(i.weight * s.inventory[id]).toFixed(1)} кг</span>
            <span className="text-amber-500 w-12 text-right">{i.value}</span>
          </div>
        ) : (
          <div
            key={id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('item', id)}
            onClick={() => setSel(id)}
            onDoubleClick={() => useItem(id)}
            className={`border p-1 h-20 text-[10px] cursor-pointer flex flex-col justify-between ${sel === id ? 'border-amber-500 bg-amber-500/10' : 'border-stone-700 hover:border-stone-500'}`}
          >
            <div className="leading-tight">{i.name}</div>
            <div className="flex justify-between text-stone-500">
              <span>{eq ? 'E' : ''}</span>
              <span>×{s.inventory[id]}</span>
            </div>
          </div>
        )
      })}
      {!ids.length && <div className="text-stone-500 text-xs p-4">Пусто</div>}
    </div>
  )
}
