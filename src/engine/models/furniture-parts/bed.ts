import { bx, std } from '../primitives'
import type { FurnitureMeshContext } from './context'
export function buildBed(ctx: FurnitureMeshContext) {
  const { g, steel, cloth, dark } = ctx

  g.add(bx(steel, 0.9, 0.14, 2.0, 0, 0.42, 0))
  // рама
  g.add(bx(cloth, 0.82, 0.16, 1.9, 0, 0.56, 0))
  // матрас
  g.add(bx(std('#8a8270'), 0.7, 0.12, 0.35, 0, 0.66, -0.72))
  // подушка
  g.add(bx(std('#4c5440'), 0.84, 0.1, 1.0, 0, 0.66, 0.36))
  // одеяло
  for (const [x, z] of [
    [-0.38, -0.9],
    [0.38, -0.9],
    [-0.38, 0.9],
    [0.38, 0.9],
  ])
    g.add(bx(dark, 0.07, 0.36, 0.07, x, 0.18, z))
}
