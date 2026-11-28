import type { B } from '../builder'
import { D, W } from './dimensions'

export function buildArchiveEntrance(b: B) {
  b.door(0, D / 2, 3.6, 3.5, 0, {
    mode: 'up',
    name: 'Шлюз Объекта К',
    openFlag: 'archive_open',
    lock: { key: 'k_archive', pick: 70, hack: 'archive_door', power: 'archive_breaker' },
    id: 'arch_gate',
  })
  b.box(0, 3.75, D / 2 + 0.3, 4.4, 0.4, 0.6, 'hazard', { solid: false })
  b.terminal(-3.8, D / 2 + 0.7, 0, 'archive_door', 0)
  b.device(3.8, D / 2 + 0.7, 'intercom', 0, { node: 'door' })
  b.device(W / 2 + 0.7, 3, 'breaker_ext', 1.57)
}
