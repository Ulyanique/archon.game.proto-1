import type { GenerationContext } from './context'
export function buildCamp(ctx: GenerationContext) {
  const { b, r, loot, danger } = ctx

  b.lamp(0, 0, 'amber', 3)
  b.tent(-7, -5, 0)
  b.tent(8, -3, 0.5)
  b.container(4, 5, 0, 0, 'Мешок добычи', loot(), { id: b.id('c') })
  for (let i = 0; i < 6; i++) b.crate((r() - 0.5) * 20, (r() - 0.5) * 20)
  b.enemy('raider', -5, 4, { raid: true, alert: true })
  b.enemy('raider', 6, -8, {
    raid: true,
    alert: true,
    patrol: [
      [6, -8],
      [-6, -8],
      [0, 6],
    ],
  })
  if (danger > 0.25 || r() < 0.4) b.enemy('raider_heavy', 0, -12, { raid: true, alert: true })
  // логово роевиков рядом с лагерем — быстрый зверь, требует дистанции
  if (r() < 0.3 + danger * 0.4) {
    b.enemy('swarm', 10, 8, {})
    b.enemy('swarm', 12, 6, {})
  }
}
