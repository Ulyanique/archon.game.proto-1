export type ItemCat =
  | 'weapon'
  | 'ammo'
  | 'armor'
  | 'clothes'
  | 'medicine'
  | 'tool'
  | 'component'
  | 'electronics'
  | 'document'
  | 'artifact'
  | 'key'
  | 'food'
  | 'water'
  | 'quest'

export interface UseEffect {
  heal?: number
  food?: number
  water?: number
  rad?: number
  bleed?: boolean
  infection?: boolean
  stamina?: number
  message?: string
}

export interface Item {
  id: string
  name: string
  cat: ItemCat
  weight: number
  value: number
  desc: string
  use?: UseEffect
  dr?: number
  tags?: string[]
  maxStack?: number
  quest?: boolean
}
