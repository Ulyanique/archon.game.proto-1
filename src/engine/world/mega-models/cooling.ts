import * as THREE from 'three'
import type { GenerationContext } from './context'
export function buildCooling(ctx: GenerationContext) {
  const { m, sil, lit, bx } = ctx

  for (let k = 0; k < 3; k++) {
    const c = new THREE.CylinderGeometry(m.w * 0.35, m.w * 0.62, m.h * 0.6, 14, 1)
    c.translate((k - 1) * m.w * 1.5, m.h * 0.3, 0)
    sil.push(c)
    bx(lit, (k - 1) * m.w * 1.5, m.h * 0.6 + 3, 0, 8, 4, 8)
  }
  bx(sil, 0, 14, 0, m.w * 4.8, 28, m.w * 1.4)
}
