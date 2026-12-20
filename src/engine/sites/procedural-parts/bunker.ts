import type { GenerationContext } from './context'
export function buildBunker(ctx: GenerationContext) {
  const { b, r, furn, loot, termId } = ctx

  b.building(0, 0, 12, 10, 3.6, 's', 'concrete', { doorW: 2.4 })
  b.door(0, 5, 2.4, 2.8, 0, {
    mode: 'slide',
    name: 'Люк бункера',
    lock: { pick: 35 + Math.floor(r() * 35), hack: 'bunker' + b.s.id },
    id: b.id('d'),
  })
  b.terminal(2.5, -4.2, 0, termId(), 0)
  b.container(-3, -3.5, 0, 0, 'Сейф', [...loot(), ...loot()], { id: b.id('c'), lock: 30 + Math.floor(r() * 30) })
  b.container(3.5, 2, 0, 1.5, 'Ящик припасов', loot(), { id: b.id('c') })
  b.ceilLamp(0, 0, 3.1, 'red')
  // бункер обустроен: нары, стол с картой, шкафчик с фильтрами
  furn('bed', -3.6, 2.6, Math.PI / 2)
  furn('desk', 3.4, -1.2, -Math.PI / 2)
  furn('chair', 2.2, -1.2, Math.PI / 2)
  furn('lockerbank', 0.6, 3.6, Math.PI)
  furn('stove', -4.4, -3.4, 0)
  if (r() < 0.45) {
    b.secret(-6, 0, 0, 1.2, 2.4, 1.57, { id: b.id('x'), name: 'Подозрительная панель', loot: 'x' })
    b.container(
      -9,
      0,
      0,
      1.57,
      'Потайной ящик',
      [
        ['w_rifle', 1],
        ['a_762', 20],
        ['m_stim', 2],
      ],
      { id: b.id('c'), secret: true },
    )
    b.wall('z', -6, -5, 5, 3.6, 0.5, 'concrete', [])
  }
  b.enemy('turret', 6, 10, { guard: 'free', pad: true })
  if (r() < 0.6)
    b.enemy('sentry', 0, 12, {
      guard: 'free',
      patrol: [
        [-10, 12],
        [10, 12],
        [10, -10],
      ],
    })
  b.lamp(-7, 9, 'amber', 3.6)
}
