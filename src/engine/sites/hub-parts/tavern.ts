import type { B } from '../builder'

export function buildHubTavern(b: B) {
  // закусочная «Дно бочки»
  b.building(36, 4, 9, 8, 3.6, 'w', 'concrete2', { doorW: 2.4 })
  b.box(37.5, 0.55, 3.2, 1.0, 1.1, 5, 'rust')
  b.crate(33, 7.8)
  b.barrel(39.8, 7.5)
  b.ceilLamp(36, 4, 3.2, 'amber')
}
