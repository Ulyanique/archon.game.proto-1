import { ITEMS, RECIPES } from '../../../game/data'
import { craft, recipeStatus } from '../../../game/logic'
import { Tag } from '../../kit'
import type { InventoryViewState } from './useInventoryController'
export function Crafting({ ctx }: { ctx: InventoryViewState }) {
  const { s } = ctx
  return (
    <div className="flex-1 overflow-y-auto min-h-0 space-y-1">
      <div className="text-[11px] text-stone-500 mb-2">Рецепты открываются через навыки, перки и найденные чертежи.</div>
      {RECIPES.map((r) => {
        const st = recipeStatus(r)
        return (
          <div key={r.id} className="border border-stone-800 p-2 flex items-center gap-3">
            <div className="flex-1">
              <div className="text-sm text-amber-200">{r.name}</div>
              <div className="text-[11px] text-stone-500">
                {Object.entries(r.needs)
                  .map(([i, n]) => `${ITEMS[i].name} ×${n} (${s.inventory[i] ?? 0})`)
                  .join(', ')}
              </div>
            </div>
            {st ? <Tag tone="gray">{st}</Tag> : null}
            <button className="btn good" disabled={!!st} onClick={() => craft(r.id)}>
              Создать
            </button>
          </div>
        )
      })}
    </div>
  )
}
