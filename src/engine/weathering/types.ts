export type WearKind = 'rain' | 'splash' | 'repair' | 'rust' | 'shoe' | 'paintChip' | 'dust'
export const WEAR_SIZE = 128
export interface WearSample {
  u: number
  v: number
  grain: number
  coarse: number
  variant: number
}
export interface WearProfile {
  color: number[]
  alpha: (sample: WearSample) => number
}
