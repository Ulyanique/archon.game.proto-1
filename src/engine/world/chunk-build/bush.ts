import * as THREE from 'three'
import { _e, _m, _p, _q, _s2 } from '../streaming-resources'
import { greenBushMaterial } from '../vegetation'
import type { StaticBuildContext } from './context'
export function buildBush(ctx: StaticBuildContext) {
  const { s, lx, lz, furnMats, push } = ctx

  // Пучок травы: два скрещённых квада с альфа-текстурой стеблей (классический
  // «cross-billboard»). Комки листвы читались как зелёные валуны.
  const h = s.r * 3.2,
    w = s.r * 2.6

  for (let i = 0; i < 2; i++) {
    const gg = new THREE.PlaneGeometry(w, h)
    _e.set(0, s.seed * 6.28 + (i * Math.PI) / 2, 0)
    _q.setFromEuler(_e)
    _m.compose(_p.set(lx, s.y + h * 0.5 - 0.05, lz), _q, _s2.set(1, 1, 1))
    gg.applyMatrix4(_m)
    if (s.green) {
      const m = greenBushMaterial()
      furnMats.set(m.uuid, m)
      push('furn:' + m.uuid, gg)
    } else push('bush', gg)
  }
}
