import type { GenerationContext } from './context'
export function buildRuin(ctx: GenerationContext) {
  const { b, r, fr, furnishRoom, pick, loot, termId, danger } = ctx

  for (let i = 0; i < 4; i++) {
    const w = 5 + r() * 9,
      a = r() * 6.28,
      d = 6 + r() * 14
    b.box(Math.cos(a) * d, 1.6, Math.sin(a) * d, w, 3.2 - r() * 1.2, 0.6, pick(['concrete', 'concrete2', 'rust']), { ry: a + r() })
  }
  const rw = 10 + r() * 4
  b.building(0, 0, rw, 8, 3.6, pick(['n', 's', 'e', 'w']), 'concrete2', { roof: r() > 0.5, gaps: { e: [{ c: 0, w: 1.5, top: 2.2 }] } })
  // в руинах кто-то жил: обломки мебели, койка, очаг
  furnishRoom(rw, 8, { fire: fr() > 0.5 })
  b.container(1, 0, 0, 0, 'Ящик', loot(), { id: b.id('c') })
  b.container(-3, 2, 0, 1.5, 'Шкаф', loot(), { id: b.id('c') })
  b.terminal(3.5, -3, 0, termId(), 0)
  b.lamp(8, 8, 'amber', 3.6)
  for (let i = 0; i < 5; i++) pick([b.crate.bind(b), (x: number, z: number) => b.barrel(x, z)])((r() - 0.5) * 24, (r() - 0.5) * 24)
  if (r() < 0.35 + danger * 0.4) b.enemy(pick(['hound', 'raider']), 8, -8)
  if (r() < 0.2 + danger * 0.3) b.enemy('hound', -9, 6)
}
