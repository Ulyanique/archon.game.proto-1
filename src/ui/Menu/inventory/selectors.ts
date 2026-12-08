import { ITEMS, type ItemCat } from '../../../game/data'
export type InventoryCategory = 'all' | ItemCat
export type InventorySort = 'name' | 'weight' | 'value'
export function inventoryIds(inventory: Record<string, number>, cat: InventoryCategory, q: string, sort: InventorySort) {
  const ids = Object.keys(inventory).filter(
    (id) => ITEMS[id] && (cat === 'all' || ITEMS[id].cat === cat) && ITEMS[id].name.toLowerCase().includes(q.toLowerCase()),
  )

  ids.sort((a, b) =>
    sort === 'name'
      ? ITEMS[a].name.localeCompare(ITEMS[b].name)
      : sort === 'weight'
        ? ITEMS[b].weight * inventory[b] - ITEMS[a].weight * inventory[a]
        : ITEMS[b].value - ITEMS[a].value,
  )
  return ids
}
export function inventoryCategories(inventory: Record<string, number>) {
  return [
    'all',
    ...Array.from(
      new Set(
        Object.keys(inventory)
          .map((i) => ITEMS[i]?.cat)
          .filter(Boolean),
      ),
    ),
  ] as ('all' | ItemCat)[]
}
