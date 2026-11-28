import { Crafting } from '../inventory/crafting'
import { Details } from '../inventory/details'
import { Items } from '../inventory/items'
import { Toolbar } from '../inventory/toolbar'
import { useInventoryController } from '../inventory/useInventoryController'
import { Weight } from '../inventory/weight'
export function InventoryTab() {
  const ctx = useInventoryController()
  const { sub } = ctx
  return (
    <div className="grid grid-cols-[1fr_340px] gap-4 h-full">
      <div className="flex flex-col min-h-0">
        <Toolbar ctx={ctx} />
        {sub === 'items' ? <Items ctx={ctx} /> : <Crafting ctx={ctx} />}
        <div className="mt-2">
          <Weight ctx={ctx} />
        </div>
      </div>
      <Details ctx={ctx} />
    </div>
  )
}
