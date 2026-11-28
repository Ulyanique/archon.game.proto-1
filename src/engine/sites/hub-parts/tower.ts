import type { B } from '../builder'

export function buildHubTower(b: B) {
  // смотровая башня с лифтом
  const TX = 32,
    TZ = 30
  for (const [sx, sz] of [
    [-3.4, -3.4],
    [3.4, -3.4],
    [-3.4, 3.4],
    [3.4, 3.4],
  ])
    b.box(TX + sx, 4.4, TZ + sz, 0.6, 8.8, 0.6, 'metal')
  b.box(TX, 8.6, TZ - 2.5, 7.6, 0.3, 2.1, 'metal')
  b.box(TX, 8.6, TZ + 2.5, 7.6, 0.3, 2.1, 'metal')
  b.box(TX - 2.5, 8.6, TZ, 2.1, 0.3, 3.0, 'metal')
  b.box(TX + 2.5, 8.6, TZ, 2.1, 0.3, 3.0, 'metal')
  b.box(TX, 9.3, TZ - 3.7, 7.8, 1.1, 0.12, 'dark')
  b.box(TX, 9.3, TZ + 3.7, 7.8, 1.1, 0.12, 'dark')
  b.box(TX - 3.7, 9.3, TZ, 0.12, 1.1, 7.4, 'dark')
  b.box(TX + 3.7, 9.3, TZ, 0.12, 1.1, 7.4, 'dark')
  b.add({ k: 'lift', x: TX, y: b.s.y0, z: TZ, y1: 8.75, size: 2.7 })
  b.container(
    TX - 2.8,
    TZ - 2.8,
    8.75,
    0,
    'Ящик наблюдателя',
    [
      ['w_rifle', 1],
      ['a_762', 30],
      ['t_scanner', 1],
      ['g_frag', 2],
    ],
    { id: 'tower_box' },
  )
}
