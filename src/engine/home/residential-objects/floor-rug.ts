import { Parts, batchStaticAssembly } from '../../assemblies'
import { mat } from '../../materials'

export function buildFloorRug(w: number, d: number, stripeMat: string) {
  const p = new Parts()
  p.box('rug-base', mat('cloth'), [w, 0.01, d], [0, 0.005, 0])
  p.box('rug-stripe-n', mat(stripeMat as any), [w - 0.16, 0.012, 0.12], [0, 0.006, -d / 2 + 0.16])
  p.box('rug-stripe-s', mat(stripeMat as any), [w - 0.16, 0.012, 0.12], [0, 0.006, d / 2 - 0.16])
  batchStaticAssembly(p.g)
  return p.g
}
