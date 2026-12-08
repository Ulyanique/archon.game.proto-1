import { useMemo, useState } from 'react'
import { ITEMS, RECIPES, WEAPONS, type ItemCat } from '../../../game/data'
import { carryMax, recipeStatus, weightOf } from '../../../game/logic'
import { useGame } from '../../../game/store'
import { compareValue } from './comparison'
import { inventoryCategories, inventoryIds } from './selectors'
export function useInventoryController() {
  const s = useGame()

  const [cat, setCat] = useState<'all' | ItemCat>('all')

  const [q, setQ] = useState('')

  const [sort, setSort] = useState<'name' | 'weight' | 'value'>('name')

  const [view, setView] = useState<'list' | 'grid'>('list')

  const [sel, setSel] = useState<string | null>(null)

  const [sub, setSub] = useState<'items' | 'craft'>('items')

  const [qty, setQty] = useState(1)

  const ids = inventoryIds(s.inventory, cat, q, sort)

  const cats = useMemo(() => inventoryCategories(s.inventory), [s.inventory])

  const it = sel && s.inventory[sel] ? ITEMS[sel] : null

  const w = it ? WEAPONS[it.id] : null

  const curW = WEAPONS[s.equipped.weapon]

  const curArmor = s.equipped.armor ? (ITEMS[s.equipped.armor]?.dr ?? 0) : 0

  const wt = weightOf(),
    cm = carryMax()

  const cmp = compareValue

  const readyRecipes = RECIPES.filter((r) => !recipeStatus(r))
  return {
    s,
    cat,
    setCat,
    q,
    setQ,
    sort,
    setSort,
    view,
    setView,
    sel,
    setSel,
    sub,
    setSub,
    qty,
    setQty,
    ids,
    cats,
    it,
    w,
    curW,
    curArmor,
    wt,
    cm,
    cmp,
    readyRecipes,
  }
}
export type InventoryViewState = ReturnType<typeof useInventoryController>
