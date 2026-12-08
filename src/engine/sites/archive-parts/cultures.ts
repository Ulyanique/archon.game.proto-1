import type { B } from '../builder'

export function buildArchiveCultures(b: B) {
  // внутри
  for (let i = -3; i <= 3; i++) {
    b.box(i * 3.4, 0.35, -7, 1.5, 0.7, 1.5, 'dark')
    b.box(i * 3.4, 2.1, -7, 1.2, 2.8, 1.2, 'bio')
    b.box(i * 3.4, 3.65, -7, 1.5, 0.3, 1.5, 'dark', { solid: false })
  }
  b.terminal(-4, -10.2, 0, 'archive_main', 0)
  b.device(5.5, -10.2, 'router', 0)
  b.device(-10, -10.3, 'breaker_main', 0)
}
