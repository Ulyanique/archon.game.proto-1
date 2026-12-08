import type { Rnd, Spec } from '../types'

// r — одна непрерывная последовательность для всех стадий одного чанка.
export interface ScatterContext {
  out: Spec[]
  cx: number
  cz: number
  x0: number
  z0: number
  r: Rnd
  dist: number
  danger: number
  nearSite: (x: number, z: number, pad: number) => boolean
}
