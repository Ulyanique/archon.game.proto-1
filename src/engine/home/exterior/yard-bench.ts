import { Parts } from '../../assemblies'
import { mat } from '../../materials'
import { finishHomeObject } from '../finish-object'

export function buildYardBench() {
  const p = new Parts()
  const wood = mat('wood')
  const steel = mat('metal')
  for (let i = 0; i < 4; i++) p.box('bench-seat-slat', wood, [1.3, 0.07, 0.095], [0, 0.48, (i - 1.5) * 0.1])
  for (const x of [-0.48, 0.48]) {
    p.box('bench-leg', steel, [0.07, 0.47, 0.38], [x, 0.23, 0])
    p.box('bench-back-upright', steel, [0.055, 0.76, 0.055], [x, 0.78, -0.16])
  }
  for (let i = 0; i < 3; i++) p.box('bench-back-slat', wood, [1.18, 0.11, 0.055], [0, 0.78 + i * 0.15, -0.16])
  return finishHomeObject(p, 'res:exterior:yard-bench', -19.55, 0, 31.65, Math.PI)
}
