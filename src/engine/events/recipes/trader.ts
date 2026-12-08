import { spawnSpec } from '../../interact'
import { spec } from '../shared'
import type { EventBuildContext } from '../types'
export function buildEventTrader(ctx: EventBuildContext) {
  const { cx, cz, gy, ck } = ctx

  spawnSpec(spec(0, 'npc', cx, gy, cz, { npc: 'mama', generic: true, name: 'Бродячий торговец' }), ck)
  spawnSpec(spec(1, 'prop', cx + 2, gy + 0.6, cz + 1, { type: 'crate', kind: 'metal', size: 0.9 }), ck)
}
