import { Categories } from './categories'
import { ItemList } from './item-list'
import { QuickSlots } from './quick-slots'
import type { InventoryViewState } from './useInventoryController'
export function Items({ ctx }: { ctx: InventoryViewState }) {
  return (
    <>
      <Categories ctx={ctx} />
      <ItemList ctx={ctx} />
      <QuickSlots ctx={ctx} />
    </>
  )
}
