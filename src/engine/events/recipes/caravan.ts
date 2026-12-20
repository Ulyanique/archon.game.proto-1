import { spawnSpec } from '../../interact'
import { spec } from '../shared'
import type { EventBuildContext } from '../types'
export function buildEventCaravan(ctx: EventBuildContext) {
  const { cx, cz, gy, ck } = ctx

  spawnSpec(spec(0, 'npc', cx, gy, cz, { npc: 'oskar', generic: true, name: 'Караванщик' }), ck)
  spawnSpec(spec(1, 'npc', cx + 3, gy, cz + 2, { npc: 'mama', generic: true, name: 'Караванщица' }), ck)
  for (let i = 0; i < 3; i++) spawnSpec(spec(10 + i, 'prop', cx + 5 + i, gy + 0.6, cz + 5, { type: 'crate', kind: 'rust', size: 1 }), ck)
  spawnSpec(spec(20, 'pickup', cx - 2, gy + 0.6, cz - 2, { item: 'f_ration', n: 2 }), ck)
}
