import { B } from '../builder'
export interface GenerationContext {
  b: B
  r: () => number
  fr: () => number
  furn: (kind: string, lx: number, lz: number, ry?: number) => void
  furnishRoom: (w: number, d: number, o?: { fire?: boolean; beds?: number }) => void
  pick: <T>(a: T[]) => T
  loot: () => [string, number][]
  termId: () => string
  danger: number
}
