export interface Site {
  id: string
  ci: number
  cj: number
  x: number
  z: number
  r: number
  type: string
  name: string
  y0: number
}

export interface Mega {
  id: string
  x: number
  z: number
  type: 'spire' | 'slab' | 'cooling'
  seed: number
  w: number
  h: number
}
