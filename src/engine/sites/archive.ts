import { B } from './builder'

// ───────────────────────── ОБЪЕКТ К ─────────────────────────
export function buildArchive(b: B) {
  const W = 30,
    D = 22,
    H = 6,
    T = 0.8
  b.box(0, 0.05, 0, W + 2, 0.1, D + 2, 'concrete2')
  b.wall('x', -D / 2, -W / 2, W / 2, H, T, 'concrete')
  b.wall('z', W / 2, -D / 2, D / 2, H, T, 'concrete')
  b.wall('z', -W / 2, -D / 2, D / 2, H, T, 'concrete', [{ c: -4, w: 1.6, bottom: 1.3, top: 3.8 }])
  b.wall('x', D / 2, -W / 2, W / 2, H, T, 'concrete', [{ c: 0, w: 3.6, top: 3.5 }])
  b.wall('x', 3, -W / 2, W / 2, H, 0.5, 'concrete2', [{ c: 0, w: 3.2, top: 3.2 }])
  b.box(0, H + 0.2, 0, W + 1.5, 0.4, D + 1.5, 'concrete2')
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
  // внутри
  for (let i = -3; i <= 3; i++) {
    b.box(i * 3.4, 0.35, -7, 1.5, 0.7, 1.5, 'dark')
    b.box(i * 3.4, 2.1, -7, 1.2, 2.8, 1.2, 'bio')
    b.box(i * 3.4, 3.65, -7, 1.5, 0.3, 1.5, 'dark', { solid: false })
  }
  b.terminal(-4, -10.2, 0, 'archive_main', 0)
  b.device(5.5, -10.2, 'router', 0)
  b.device(-10, -10.3, 'breaker_main', 0)
  b.wall('x', -11, -3, 3, 0.01, 0.01, 'concrete')
  b.secret(0, -11, 0, 1.6, 2.7, 0, { id: 'secret_arch', name: 'Подозрительная панель', loot: 'secret_arch' })
  b.building(0, -14, 5.6, 5, 3.4, null, 'concrete2', { skip: { s: true }, roofMat: 'concrete2' })
  b.container(
    0,
    -15.4,
    0,
    0,
    'Холодильная камера',
    [
      ['art_mira', 1],
      ['doc_harper', 1],
      ['m_stim', 2],
    ],
    { id: 'arch_secret_box', secret: true },
  )
  b.container(
    10.5,
    -5,
    0,
    0,
    'Технический шкаф',
    [
      ['e_battery', 1],
      ['c_circuit', 4],
      ['t_hackkit', 1],
    ],
    { id: 'arch_box1' },
  )
  b.container(
    -12,
    6,
    0,
    1.57,
    'Склад персонала',
    [
      ['f_ration', 3],
      ['d_water', 2],
      ['m_radaway', 1],
      ['a_cell', 4],
    ],
    { id: 'arch_box2' },
  )
  // комната персонала: стол, койка, шкафчики и обогрев — объект был «складом без людей»
  b.furn('desk', -9.6, 6.6, 0, Math.PI / 2)
  b.furn('chair', -8.4, 6.6, 0, -Math.PI / 2)
  b.furn('bed', 8.6, 8.4, 0, Math.PI / 2)
  b.furn('lockerbank', -12.4, 2.2, 0, Math.PI / 2)
  b.furn('shelf', -12.2, -1.6, 0, Math.PI / 2)
  b.furn('barrelfire', 6.2, 2.4, 0, 0)
  b.furn('cratebox', 11.4, 2.6, 0, 0.3)
  b.furn('stove', -6.4, -10.2, 0, 0)
  b.container(
    12.5,
    7,
    0,
    -1.57,
    'Тайник маршрутизации',
    [
      ['w_plasma', 1],
      ['a_cell', 10],
      ['ar_exo', 1],
      ['art_shunt', 1],
    ],
    { id: 'arch_cache', needFlag: 'power_private', lockedMsg: 'Заперто. Система признаёт только владельца маршрута.' },
  )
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
  // снаружи
  for (const [x, z] of [
    [-9, 15],
    [9, 15],
    [-20, -9],
    [20, 12],
  ])
    b.lamp(x, z, 'amber', 5)
  b.crate(-15.9, -4.0, 0.5)
  b.crate(-17.5, -1.2, 0.5)
  b.crate(-18.6, -6.5, 0.5)
  b.crate(-17.0, -7.2, 0.5)
  b.barrel(-14.2, -10.6)
  b.barrel(14, 14)
  b.pickup('f_noodle', 2, -17.2, -3.8)
  b.add({ k: 'turretpad', x: b.s.x - 7, y: b.s.y0, z: b.s.z + 15 })
  b.add({ k: 'turretpad', x: b.s.x + 7, y: b.s.y0, z: b.s.z + 15 })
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
  // антенна
  b.box(14, 9.5, 8, 0.5, 7, 0.5, 'metal')
  b.box(14, 13.2, 8, 3, 0.15, 0.15, 'metal', { solid: false })
}
