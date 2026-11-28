import type { B } from '../builder'

export function buildArchiveStorage(b: B) {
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
}
