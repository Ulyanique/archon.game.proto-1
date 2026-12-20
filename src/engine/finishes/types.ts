export type Finish = 'limePlaster' | 'castConcrete' | 'paintedSteel'
export const FINISH_SIZE = 128
export interface FinishPixels {
  size: number
  color: Uint8Array
  roughness: Uint8Array
  height: Uint8Array
}
