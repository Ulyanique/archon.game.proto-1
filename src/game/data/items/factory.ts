import type { Item, ItemCat } from './types'
export const I = (
  id: string,
  name: string,
  cat: ItemCat,
  weight: number,
  value: number,
  desc: string,
  extra: Partial<Item> = {},
): Item => ({ id, name, cat, weight, value, desc, ...extra })
