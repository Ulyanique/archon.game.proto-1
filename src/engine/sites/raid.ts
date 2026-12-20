import { B } from './builder'

// ───────────────────────── Лагерь Крыс ─────────────────────────
export function buildRaid(b: B) {
  b.lamp(0, 0, 'amber', 3.2)
  b.box(0, 0.12, 0, 2.6, 0.24, 2.6, 'rust', { solid: false })
  b.tent(-12, -8, 0)
  b.tent(11, -9, 0.4)
  b.tent(-13, 9, 1.2)
  b.box(0, 1.3, -18, 22, 2.6, 0.6, 'rust')
  b.box(-18, 1.3, -2, 0.6, 2.6, 16, 'rust')
  b.box(18, 1.3, 4, 0.6, 2.6, 22, 'rust', { ry: 0.0 })
  for (const [x, z] of [
    [-5, 6],
    [7, 6],
    [2, 14],
    [-9, -2],
    [14, -1],
  ])
    b.crate(x, z)
  for (const [x, z] of [
    [6, -2],
    [-3, -6],
    [10, 3],
  ])
    b.barrel(x, z)
  b.box(6, 0.4, -4, 2, 0.8, 1.2, 'metal')
  b.terminal(6, -4.2, 0, 'raider', 0.8)
  b.container(
    -8,
    4,
    0,
    0,
    'Склад Крыс',
    [
      ['a_9mm', 24],
      ['f_ration', 3],
      ['c_scrap', 6],
      ['m_stim', 1],
      ['w_smg', 1],
    ],
    { id: 'raid_box1', lock: 40 },
  )
  b.container(
    14,
    -6,
    0,
    1.2,
    'Ящик с трофеями',
    [
      ['e_relay', 1],
      ['c_circuit', 3],
      ['a_762', 12],
      ['ar_plates', 1],
    ],
    { id: 'raid_box2' },
  )
  b.npc('nails', 0, 3)
  b.enemy('raider', -6, -3, {
    raid: true,
    patrol: [
      [-6, -3],
      [8, -5],
      [6, 8],
    ],
  })
  b.enemy('raider', 9, 5, { raid: true })
  b.enemy('raider', -10, 2, {
    raid: true,
    patrol: [
      [-10, 2],
      [-3, 10],
    ],
  })
  b.enemy('raider_heavy', 3, -10, { raid: true })
  b.enemy('hound', 15, 10, { raid: true })
}
