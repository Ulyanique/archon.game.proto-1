import type { GenerationContext } from './context'
export function buildHamlet(ctx: GenerationContext) {
  const { b, r, furn, pick, loot, termId } = ctx

  b.building(-10, -4, 8, 7, 3.4, 's', 'concrete2')
  b.building(10, 2, 7, 7, 3.4, 'w', 'rust')
  b.box(0, 0.5, 8, 4, 1, 1, 'metal')
  b.lamp(0, 0, 'amber', 4)
  b.lamp(14, -6, 'amber', 4)
  b.container(-10, -6, 0, 0, 'Шкаф', loot(), { id: b.id('c') })
  b.terminal(12.5, 5, 3.14, termId(), 0)
  // быт хутора: стол под навесом, койки в домах, костёр, ящики
  furn('table', 0, 8, 0)
  furn('chair', 0, 9.4, Math.PI)
  furn('chair', 1.2, 7.6, Math.PI * 0.5)
  furn('barrelfire', 0, 5.0)
  furn('bed', -12.2, -4.0, Math.PI / 2)
  furn('bed', 8.6, 2.0, -Math.PI / 2)
  furn('lockerbank', 12.0, 0.4, -Math.PI / 2)
  furn('shelf', -8.4, -1.0, Math.PI / 2)
  b.add({
    k: 'npc',
    id: 'hn:' + b.s.id + ':a',
    npc: 'ruth',
    generic: true,
    name: pick(['Жилец', 'Сторож', 'Огородник', 'Механик']),
    x: b.s.x - 2,
    y: b.s.y0,
    z: b.s.z + 3,
  })
  b.add({
    k: 'npc',
    id: 'hn:' + b.s.id + ':b',
    npc: 'dash',
    generic: true,
    name: pick(['Лудильщик', 'Староста', 'Скупщик']),
    x: b.s.x + 6,
    y: b.s.y0,
    z: b.s.z - 3,
  })
  for (let i = 0; i < 4; i++) b.crate((r() - 0.5) * 24, (r() - 0.5) * 24)
}
