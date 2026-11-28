import { B } from './builder'

// ───────────────────────── Релейная станция ─────────────────────────
export function buildRelay(b: B) {
  b.box(0, 13, 0, 0.9, 26, 0.9, 'metal')
  b.box(0, 22, 0, 6, 0.2, 0.2, 'metal', { solid: false })
  b.box(0, 18, 0, 4, 0.2, 0.2, 'metal', { solid: false })
  b.add({ k: 'lamp', x: b.s.x, y: b.s.y0 + 26.5, z: b.s.z, kind: 'red' })
  b.building(0, 12, 7, 6, 3.4, 'n', 'concrete', { doorW: 2.2 })
  b.terminal(2.4, 14.4, 3.14, 'relay', 0)
  b.ceilLamp(0, 12, 3.0, 'white')
  // пост радиста: аппаратный стол, стул, койка дежурного, шкафчики
  b.furn('desk', -1.8, 13.6, 0, 0.2)
  b.furn('chair', -1.8, 14.8, 0, Math.PI)
  b.furn('bed', 1.8, 10.4, 0, 0)
  b.furn('lockerbank', -2.6, 9.6, 0, 0)
  b.furn('shelf', 2.6, 9.8, 0, Math.PI)
  b.container(
    -2.4,
    14.6,
    0,
    3.14,
    'Шкаф радиста',
    [
      ['c_circuit', 3],
      ['e_battery', 1],
      ['m_antibio', 1],
      ['doc_recipe_ammo', 1],
    ],
    { id: 'relay_box1' },
  )
  // фургон
  b.box(14, 1.2, 14, 4.8, 2.2, 2.2, 'rust', { ry: 0.3 })
  b.box(16.3, 0.5, 14.6, 0.7, 1, 0.7, 'rubber', { solid: false })
  b.add({ k: 'pickup', item: 'q_package', n: 1, x: b.s.x + 11, y: b.s.y0 + 0.3, z: b.s.z + 11.4, id: 'pkg_max', questItem: 'side_package' })
  b.crate(8, 10)
  b.barrel(-8, 6)
  b.crate(-9, -8, 0.5)
  b.secret(-6, -6, 0.03, 1.5, 1.5, 0, { id: 'floorplate', name: 'Странная плита в земле', loot: 'relay_cache', floor: true })
  b.container(
    -6,
    -6,
    -0.6,
    0,
    'Тайник под плитой',
    [
      ['art_shunt', 1],
      ['w_sniper', 1],
      ['a_50', 10],
      ['m_radaway', 2],
    ],
    { id: 'relay_secret_box', secret: true, hidden: true },
  )
  b.lamp(-12, 14, 'amber', 4)
  b.lamp(12, 0, 'amber', 4)
  b.enemy('sentry', 0, 0, {
    guard: 'relay',
    patrol: [
      [-18, 8],
      [18, 8],
      [18, -10],
      [-18, -10],
    ],
  })
  b.enemy('sentry', 8, -8, {
    guard: 'relay',
    patrol: [
      [18, -10],
      [-18, -10],
      [-18, 12],
      [18, 12],
    ],
  })
}
