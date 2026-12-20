import type { B } from '../builder'

export function buildArchiveAntenna(b: B) {
  // антенна
  b.box(14, 9.5, 8, 0.5, 7, 0.5, 'metal')
  b.box(14, 13.2, 8, 3, 0.15, 0.15, 'metal', { solid: false })
}
