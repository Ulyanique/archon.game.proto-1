import { Parts, batchStaticAssembly } from '../../assemblies'
import { mat } from '../../materials'

/** Soft chair pads with ties, carved back slats and a casually draped work shirt. */
export function buildDiningChairDress() {
  const p = new Parts()
  const cloth = mat('cloth')
  const wood = mat('wood')
  p.round('chair-seat-cushion', cloth, [0.4, 0.055, 0.39], [0, 0.504, 0], 0.035)
  for (const x of [-0.16, 0.16]) {
    p.beam('cushion-tie', mat('rust'), [x, 0.49, -0.16], [x, 0.43, -0.25], 0.008)
    p.box('chair-back-wood-inlay', wood, [0.38, 0.055, 0.032], [0, 0.76, -0.17])
  }
  p.round('draped-home-shirt', mat('green'), [0.31, 0.16, 0.055], [0.15, 0.58, -0.2], 0.02)
  p.box('shirt-sleeve', mat('green'), [0.18, 0.055, 0.065], [0.31, 0.53, -0.17], [0, 0, -0.22])
  batchStaticAssembly(p.g)
  return p.g
}
