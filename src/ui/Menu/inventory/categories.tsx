import { CAT_NAMES } from '../../../game/data'
import type { InventoryViewState } from './useInventoryController'
export function Categories({ ctx }: { ctx: InventoryViewState }) {
  const { cat, setCat, cats } = ctx
  return (
    <div className="flex gap-1 mb-2 flex-wrap">
      {cats.map((c) => (
        <button
          key={c}
          className={`text-[10px] px-2 py-0.5 border uppercase tracking-wider ${cat === c ? 'border-amber-500 text-amber-300' : 'border-stone-700 text-stone-500'}`}
          onClick={() => setCat(c)}
        >
          {c === 'all' ? 'Все' : CAT_NAMES[c]}
        </button>
      ))}
    </div>
  )
}
