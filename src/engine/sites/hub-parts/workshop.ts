import type { B } from '../builder'

export function buildHubWorkshop(b: B) {
  // Генераторная
  b.building(22, -14, 10, 8, 4.2, 's', 'concrete', { doorW: 2.8, gaps: { n: [{ c: 22, w: 1.4, top: 2.6 }] } })
  b.device(24.4, -16.4, 'generator', 0)
  b.terminal(19.5, -17.4, 0, 'gen', 0)
  b.ceilLamp(22, -14, 3.7, 'hub')
  // мастерская: верстак у стены, шкафчики, стеллаж с деталями
  b.furn('desk', 19.2, -13.2, 0, Math.PI / 2)
  b.furn('lockerbank', 24.8, -11.6, 0, Math.PI)
  b.furn('shelf', 20.4, -18.6, 0, 0)
  b.furn('stove', 26.2, -18.4, 0, -Math.PI / 2)
  b.furn('cratebox', 21.2, -12.2, 0, 0.2)
  b.furn('cratebox', 21.9, -12.4, 0, -0.15)
  b.secret(22, -18, 0, 1.4, 2.6, 0, { id: 'secret_hub', name: 'Подозрительная панель', loot: 'secret_hub' })
  b.building(22, -21, 4.4, 5.6, 3, null, 'concrete2', { skip: { s: true }, floor: true })
  b.container(
    22.5,
    -22.6,
    0,
    0,
    'Тайник Талии',
    [
      ['doc_harper', 1],
      ['art_shunt', 1],
      ['m_stim', 2],
      ['w_plasma', 1],
      ['a_cell', 6],
    ],
    { id: 'hub_secret_box', secret: true },
  )
  b.ceilLamp(22, -21, 2.6, 'amber')
}
