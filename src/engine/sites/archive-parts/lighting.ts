import type { B } from '../builder'

export function buildArchiveLighting(b: B) {
  for (const [x, z] of [
    [-10, -3],
    [10, -3],
    [-10, 8],
    [10, 8],
  ])
    b.ceilLamp(x, z, 5.5, 'red')
  b.ceilLamp(0, -9, 5.5, 'green')
  b.ceilLamp(0, 7, 5.5, 'red')
  // кабель-каналы, декор
  b.box(0, 0.3, -9.5, 20, 0.2, 0.5, 'orange', { solid: false })
}
