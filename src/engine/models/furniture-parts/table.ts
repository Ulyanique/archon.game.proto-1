import * as THREE from 'three'
import { bx, cy, std } from '../primitives'
import type { FurnitureMeshContext } from './context'
export function buildTable(ctx: FurnitureMeshContext) {
  const { g, wood, steel, dark, markLight } = ctx

  g.add(bx(wood, 1.5, 0.08, 0.9, 0, 0.74, 0))
  // столешница
  for (const [x, z] of [
    [-0.66, -0.36],
    [0.66, -0.36],
    [-0.66, 0.36],
    [0.66, 0.36],
  ])
    g.add(bx(steel, 0.07, 0.72, 0.07, x, 0.37, z))

  g.add(bx(steel, 1.3, 0.05, 0.7, 0, 0.16, 0))
  // нижняя связка
  // на столе: кружка, бумаги, лампа
  g.add(cy(std('#d8d2c0'), 0.05, 0.11, 0.4, 0.83, 0.2))

  g.add(bx(std('#cfc7ae'), 0.3, 0.01, 0.22, -0.35, 0.79, 0.1))

  g.add(cy(dark, 0.02, 0.3, -0.5, 0.94, -0.24))
  g.add(cy(std('#ffd9a0', { e: '#ffd9a0', ei: 0.8 }), 0.09, 0.1, -0.5, 1.1, -0.24))

  const tableLight = new THREE.PointLight(0xffd7a0, 5, 4.5, 2)

  tableLight.position.set(-0.5, 1.03, -0.24)
  markLight(tableLight, 'task')
}
