import * as THREE from 'three'
import { _e, _m, _p, _q, _s2 } from '../streaming-resources'
import { greenBushMaterial } from '../vegetation'
import type { StaticBuildContext } from './context'
export function buildBush(ctx: StaticBuildContext) {
  const { s, lx, lz, furnMats, push } = ctx

  // Пучок травы: три скрещённых квада (шаг 60°) с альфа-текстурой стеблей
  // и лёгким наклоном для объёмного силуэта со всех ракурсов.
  const h = s.r * 3.2,
    w = s.r * 2.6

  for (let i = 0; i < 3; i++) {
    const planeH = h * (0.9 + 0.15 * ((i + s.seed) % 2)),
      gg = new THREE.PlaneGeometry(w, planeH)
    _e.set((i - 1) * 0.08, s.seed * 6.28 + (i * Math.PI) / 3, 0)
    _q.setFromEuler(_e)
    _m.compose(_p.set(lx, s.y + planeH * 0.5 - 0.05, lz), _q, _s2.set(1, 1, 1))
    gg.applyMatrix4(_m)
    if (s.green) {
      const m = greenBushMaterial()
      furnMats.set(m.uuid, m)
      push('furn:' + m.uuid, gg)
    } else push('bush', gg)
  }
}
