import type { B } from '../builder'

export function buildArchiveStaffRoom(b: B) {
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
}
