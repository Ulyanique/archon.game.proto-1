import * as THREE from 'three'
import { flashLight } from '../../ctx'
import { spawnSpec } from '../../interact'
import { spec } from '../shared'
import type { EventBuildContext } from '../types'
export function buildEventAnomaly(ctx: EventBuildContext) {
  const { cx, cz, gy, ck } = ctx

  spawnSpec(spec(0, 'prop', cx, gy + 0.5, cz, { type: 'barrel', kind: 'rad' }), ck)
  spawnSpec(spec(1, 'prop', cx + 1.6, gy + 0.5, cz + 0.8, { type: 'barrel', kind: 'rad' }), ck)
  spawnSpec(
    spec(2, 'pickup', cx + 0.8, gy + 1.1, cz - 0.9, {
      item: Math.random() < 0.35 ? 'art_shunt' : Math.random() < 0.5 ? 'e_battery' : 'm_radaway',
      n: 1,
    }),
    ck,
  )
  flashLight(new THREE.Vector3(cx, gy + 2, cz), 0x9bff6a, 40, 1.2)
}
