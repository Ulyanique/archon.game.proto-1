import { buildBunker } from './procedural-parts/bunker'
import { buildCamp } from './procedural-parts/camp'
import { buildHamlet } from './procedural-parts/hamlet'
import { buildLab } from './procedural-parts/lab'
import { buildOutpost } from './procedural-parts/outpost'
import { buildRuin } from './procedural-parts/ruin'
import type { B } from './builder'
import { createGenerationContext } from './procedural-parts/create-context'

// Диспетчер рецептов; порядок завершающего камня и постоянных ID света сохранён.
export function buildProc(b: B) {
  const r = b.r,
    t = b.s.type
  const ctx = createGenerationContext(b, r)
  if (t === 'ruin') {
    buildRuin(ctx)
  } else if (t === 'camp') {
    buildCamp(ctx)
  } else if (t === 'bunker') {
    buildBunker(ctx)
  } else if (t === 'outpost') {
    buildOutpost(ctx)
  } else if (t === 'lab') {
    buildLab(ctx)
  } else if (t === 'hamlet') {
    buildHamlet(ctx)
  }
  b.rock((r() - 0.5) * 40, (r() - 0.5) * 40, 1.5 + r() * 2)
  // Отдельные постоянные ID: свет не сдвигает ни r(), ни ID старых объектов.
  if (t === 'hamlet')
    for (const [suffix, x, z] of [
      ['west', -10, -4],
      ['east', 10, 2],
    ] as const) {
      b.add({
        id: `${b.s.id}:light-${suffix}`,
        k: 'lamp',
        x: b.s.x + x,
        y: b.s.y0 + 2.95,
        z: b.s.z + z,
        kind: 'amber',
        ceil: true,
      })
    }
}
