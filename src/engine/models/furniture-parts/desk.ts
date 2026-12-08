import * as THREE from 'three'
import { bx, cy, std } from '../primitives'
import type { FurnitureMeshContext } from './context'
export function buildDesk(ctx: FurnitureMeshContext) {
  const { g, woodDark, steel, dark, markLight } = ctx

  g.add(bx(woodDark, 1.8, 0.09, 0.8, 0, 0.76, 0))

  g.add(bx(steel, 0.5, 0.72, 0.7, -0.6, 0.38, 0))

  g.add(bx(steel, 0.06, 0.72, 0.6, 0.75, 0.38, 0))

  g.add(bx(dark, 0.42, 0.3, 0.06, 0, 0.95, -0.24))
  g.add(bx(std('#2fa07a', { e: '#2fa07a', ei: 0.5 }), 0.36, 0.24, 0.02, 0, 0.95, -0.2))

  const ml = new THREE.PointLight(0x9affc8, 0.9, 3.2, 2)
  ml.position.set(0, 0.95, -0.1)
  markLight(ml, 'screen')

  g.add(bx(std('#c9c2ab'), 0.28, 0.01, 0.2, 0.55, 0.81, 0.1))

  // Настольная лампа: читаемый локальный ориентир вместо общего высветления.
  g.add(cy(dark, 0.09, 0.035, -0.62, 0.825, 0.12))

  g.add(cy(steel, 0.012, 0.38, -0.62, 1.02, 0.12))

  g.add(cy(steel, 0.1, 0.1, -0.62, 1.24, 0.12))

  g.add(cy(std('#ffe1ae', { e: '#ffe1ae', ei: 1.3 }), 0.083, 0.012, -0.62, 1.185, 0.12))

  const task = new THREE.PointLight(0xffd7a0, 8, 5.5, 2)

  task.position.set(-0.62, 1.14, 0.12)
  markLight(task, 'task')
}
