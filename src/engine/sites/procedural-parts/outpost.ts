import type { GenerationContext } from './context'
export function buildOutpost(ctx: GenerationContext) {
  const { b, r, danger } = ctx

  b.box(0, 7, 0, 1.2, 14, 1.2, 'metal')
  b.add({ k: 'lamp', x: b.s.x, y: b.s.y0 + 14.3, z: b.s.z, kind: 'red' })
  b.box(0, 0.2, 0, 7, 0.4, 7, 'dark')
  b.container(
    5,
    4,
    0,
    0,
    'Ящик обслуживания',
    [
      ['c_circuit', 3],
      ['c_scrap', 6],
      ['a_cell', 4],
      ['e_battery', 1],
    ],
    { id: b.id('c') },
  )
  for (let i = 0; i < 4; i++)
    b.box(Math.cos(i * 1.57 + 0.7) * 12, 0.8, Math.sin(i * 1.57 + 0.7) * 12, 3.5, 1.6, 0.7, 'concrete2', { ry: i * 1.57 + 0.7 })
  b.enemy('sentry', 8, 0, {
    guard: 'free',
    patrol: [
      [8, 0],
      [0, 10],
      [-10, 0],
      [0, -10],
    ],
  })
  b.enemy('sentry', -8, 2, {
    guard: 'free',
    patrol: [
      [-8, 2],
      [-2, -9],
      [9, -2],
    ],
  })
  if (r() < 0.3 + danger * 0.5) b.enemy('walker', 0, 8, { guard: 'free' })
  // снайпер на вышке: держит дальний подход, заставляет пользоваться укрытиями
  if (r() < 0.25 + danger * 0.45) b.enemy('sniper_cult', 0, 1.2, { guard: 'free', pad: true })
}
