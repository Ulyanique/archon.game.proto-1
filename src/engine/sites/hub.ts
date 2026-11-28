import { B } from './builder'

export const hubOK = (id: string) => id

// ───────────────────────── ХАБ «Приёмная-9» ─────────────────────────
export function buildHub(b: B) {
  // плац и памятник
  b.box(0, 0.04, 0, 56, 0.08, 56, 'plaza', { solid: false })
  b.box(0, 0.5, 0, 3.4, 1.0, 3.4, 'concrete')
  b.box(0, 3, 0, 1.1, 4, 1.1, 'concrete')
  b.box(0, 5.2, 0, 2.2, 0.15, 1.5, 'orange', { ry: 0.4 })
  b.box(0, 1.1, 1.75, 2.6, 0.5, 0.1, 'dark', { solid: false })
  // периметр: 28 секций, ворота (i=7) и «технологический проём» (i=16)
  const N = 28
  for (let i = 0; i < N; i++) {
    if (i === 7 || i === 16) continue
    const th = (i / N) * Math.PI * 2
    const len = ((2 * Math.PI * 50) / N) * 1.03
    b.box(50 * Math.cos(th), 1.4, 50 * Math.sin(th), len, 2.8, 0.7, i % 3 === 0 ? 'rust' : 'concrete2', {
      ry: Math.atan2(-Math.cos(th), -Math.sin(th)),
    })
  }
  b.box(-45.5, 0.4, -18.5, 4.2, 0.6, 0.6, 'concrete2', { ry: 0.5, tilt: undefined })
  // сухие кусты/трава по краям плаца: разрывают монотонную плоскость у стен
  {
    const r = b.r
    // Куртины сухой травы: несколько «пятен» по краям плаца, в каждом 3–7 кустов.
    for (let p = 0; p < 22; p++) {
      const th = 0.15 + r() * Math.PI * 1.7,
        rr = 20 + r() * 24
      const cx = Math.cos(th) * rr,
        cz = Math.sin(th) * rr
      if (Math.abs(cx) < 14 && cz > 26) continue
      const n = 3 + Math.floor(r() * 5)
      for (let i = 0; i < n; i++) {
        const x = cx + (r() - 0.5) * 5,
          z = cz + (r() - 0.5) * 5
        if (Math.abs(x) < 12 && Math.abs(z) < 12) continue
        b.add({ k: 'bush', x: b.s.x + x, y: b.s.y0, z: b.s.z + z, r: 0.16 + r() * 0.24, seed: r() })
      }
    }
  }
  b.box(0, 3.6, 50, 11.4, 0.5, 0.9, 'hazard', { solid: false })
  // рама ворот: без стоек и перекладины при поднятом полотне ворота висят в воздухе
  for (const sx of [-5.9, 5.9]) {
    b.box(sx, 2.1, 50, 0.55, 4.2, 1.1, 'metal')
    b.box(sx, 4.35, 50, 0.9, 0.25, 1.3, 'dark', { solid: false })
  }
  b.box(0, 4.5, 50, 12.6, 0.6, 1.0, 'metal', { solid: false })
  b.box(0, 4.15, 50, 11.2, 0.12, 0.7, 'dark', { solid: false })
  b.door(0, 50, 11, 3.2, 0, { mode: 'up', name: 'Ворота «Приёмной-9»', lockFlag: 'gate_open', gate: true, openFlag: 'gate_open' })
  // Администрация
  b.building(-18, -16, 14, 10, 4.2, 's', 'concrete', { doorW: 2.8 })
  b.terminal(-23.2, -20.4, 0, 'admin', 0)
  b.box(-12.5, 0.45, -19.5, 1.8, 0.9, 0.9, 'metal')
  b.box(-12.5, 1.0, -19.5, 0.4, 0.3, 0.5, 'screen', { solid: false })
  b.box(-15.5, 0.4, -18.2, 3.0, 0.8, 1.2, 'metal')
  // кабинет: стол со стулом, картотека, полки, койка дежурного
  b.furn('desk', -21.4, -19.8, 0, 0)
  b.furn('chair', -21.4, -18.6, 0, Math.PI)
  b.furn('shelf', -12.4, -14.2, 0, -Math.PI / 2)
  b.furn('shelf', -12.4, -16.6, 0, -Math.PI / 2)
  b.furn('table', -22.6, -12.8, 0, 0)
  b.furn('chair', -22.6, -11.7, 0, Math.PI)
  b.furn('chair', -23.8, -13.6, 0, -0.4)
  b.furn('cratebox', -13.2, -20.6, 0, 0.3)
  b.furn('barrelfire', -17.5, -12.6, 0, 0)
  b.ceilLamp(-18, -16, 3.7, 'hub')
  b.ceilLamp(-22, -16, 3.7, 'hub')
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
  // торговая лавка + навес
  b.box(-14, 0.6, 17.3, 6, 1.2, 1.1, 'metal')
  for (const dx of [-3, 3]) b.box(-14 + dx, 1.7, 14.4, 0.2, 3.4, 0.2, 'dark')
  b.box(-14, 3.45, 16, 7, 0.2, 5, 'green')
  b.ceilLamp(-14, 15.8, 3.2, 'hub')
  b.crate(-18.5, 15.2)
  b.crate(-18.4, 16.4)
  b.barrel(-10.2, 14.6)
  // клиника
  b.building(18, 18, 9, 8, 3.8, 'n', 'concrete', { doorW: 2.4 })
  b.device(21.2, 20.8, 'medstation', 3.14)
  b.ceilLamp(18, 18, 3.3, 'hub')
  b.box(15.2, 0.5, 21.4, 0.9, 1.0, 1.8, 'metal')
  b.box(17.2, 0.4, 21.6, 1.8, 0.8, 0.8, 'green')
  // палата: две койки, шкаф с медикаментами, стол
  b.furn('bed', 15.0, 17.4, 0, Math.PI / 2)
  b.furn('bed', 15.0, 20.4, 0, Math.PI / 2)
  b.furn('lockerbank', 18.2, 15.2, 0, 0)
  b.furn('table', 21.2, 17.0, 0, 0)
  b.furn('chair', 21.2, 18.2, 0, Math.PI)
  b.device(11, 17, 'vending', 1.57)
  // доска работ у ворот
  b.device(6, 0.9, 'jobs', 3.14)
  // казарма
  b.building(-34, 6, 8, 14, 3.6, 'e', 'concrete2', { doorW: 2.4 })
  for (let i = 0; i < 4; i++) {
    b.furn('bed', -36.6, 0.6 + i * 3.2, 0, Math.PI / 2) // двухъярусные нары вдоль стены
    b.furn('bed', -36.6, 0.6 + i * 3.2, 1.05, Math.PI / 2)
  }
  b.furn('lockerbank', -30.6, 0.8, 0, Math.PI / 2)
  b.furn('lockerbank', -30.6, 3.0, 0, Math.PI / 2)
  b.furn('table', -33.4, 11.2, 0, 0)
  b.furn('chair', -33.4, 12.4, 0, Math.PI)
  b.furn('cratebox', -31.4, 11.4, 0, 0.25)
  b.ceilLamp(-34, 6, 3.2, 'amber')
  // часовня
  b.building(-30, -32, 8, 8, 4, 's', 'plasterB', { doorW: 2.2 })
  b.terminal(-33.3, -34.8, 0, 'church', 0)
  b.box(-30, 0.5, -35.4, 2.2, 1.0, 0.8, 'concrete')
  b.box(-30, 1.7, -35.6, 0.15, 1.6, 0.15, 'metal', { solid: false })
  b.box(-30, 2.0, -35.6, 0.9, 0.12, 0.12, 'metal', { solid: false })
  b.ceilLamp(-30, -32, 3.5, 'green')
  b.ceilLamp(-33, -35, 2.6, 'green')
  for (let i = 0; i < 3; i++) {
    b.furn('chair', -32.6, -31.2 + i * 1.6, 0, Math.PI / 2)
    b.furn('chair', -27.6, -31.2 + i * 1.6, 0, -Math.PI / 2)
  }
  b.furn('barrelfire', -30, -28.6, 0, 0) // свечи/огонь у входа
  // закусочная «Дно бочки»
  b.building(36, 4, 9, 8, 3.6, 'w', 'concrete2', { doorW: 2.4 })
  b.box(37.5, 0.55, 3.2, 1.0, 1.1, 5, 'rust')
  b.crate(33, 7.8)
  b.barrel(39.8, 7.5)
  b.ceilLamp(36, 4, 3.2, 'amber')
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
  // уличное освещение
  // светильники по периметру плаца, а не через центр: раньше столб стоял ровно на оси ворот
  for (const [x, z] of [
    [18, 22],
    [-18, 22],
    [18, -22],
    [-18, -22],
    [22, 0],
    [-22, 0],
    [12, 12],
    [-12, 12],
    [12, -12],
    [-12, -12],
    [28, 18],
    [-28, -10],
    [10, 44],
    [-10, 44],
    [24, 40],
    [-24, 40],
  ])
    b.lamp(x, z, 'hub')
  // хлам и атмосфера
  for (const [x, z] of [
    [8, -6],
    [9.2, -6.2],
    [-6, 26],
    [4, 30],
    [-20, 30],
    [40, -14],
    [41, -15.2],
    [-8, -26],
    [30, -28],
  ])
    b.crate(x, z, 0.5)
  for (const [x, z] of [
    [-3, -12],
    [10, 30],
    [-30, 20],
    [27, 25],
  ])
    b.barrel(x, z)
  b.box(-44, 0.9, 12, 0.6, 1.8, 6, 'rust')
  b.box(14, 0.4, 4, 3.2, 0.8, 0.8, 'concrete')
  b.box(6, 0.45, 8, 2.0, 0.9, 0.8, 'concrete')
  for (const id of ['crowe', 'talia', 'oskar', 'mama', 'bollard', 'nul', 'max', 'op4', 'kira', 'ivonne', 'tim', 'ruth', 'dash']) b.npc(id)
  // курьерская посылка — для заметки: найдите дыру
  b.pickup('c_scrap', 3, -42, -16)
  b.pickup('f_ration', 1, 12, 40)
  b.enemy('hound', 0, 0, { disabled: true })
  b.specs.pop()
}
