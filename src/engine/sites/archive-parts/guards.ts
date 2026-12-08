import type { B } from '../builder'

export function populateArchive(b: B) {
  b.enemy('turret', -7, 15, { guard: 'archive', pad: true })
  b.enemy('turret', 7, 15, { guard: 'archive', pad: true })
  b.enemy('sentry', 0, 22, {
    guard: 'archive',
    patrol: [
      [-18, 20],
      [18, 20],
      [22, -14],
      [-22, -14],
    ],
  })
  b.enemy('sentry', 10, -20, {
    guard: 'archive',
    patrol: [
      [22, -14],
      [-22, -14],
      [-20, 20],
      [20, 20],
    ],
  })
  b.enemy('walker', -2, -2, {
    guard: 'archive',
    inside: true,
    patrol: [
      [-8, -4],
      [8, -4],
      [8, 6],
      [-8, 6],
    ],
  })
}
