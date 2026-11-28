import type { B } from '../builder'
import { D, H, T, W } from './dimensions'

export function buildArchiveShell(b: B) {
  b.box(0, 0.05, 0, W + 2, 0.1, D + 2, 'concrete2')
  b.wall('x', -D / 2, -W / 2, W / 2, H, T, 'concrete')
  b.wall('z', W / 2, -D / 2, D / 2, H, T, 'concrete')
  b.wall('z', -W / 2, -D / 2, D / 2, H, T, 'concrete', [{ c: -4, w: 1.6, bottom: 1.3, top: 3.8 }])
  b.wall('x', D / 2, -W / 2, W / 2, H, T, 'concrete', [{ c: 0, w: 3.6, top: 3.5 }])
  b.wall('x', 3, -W / 2, W / 2, H, 0.5, 'concrete2', [{ c: 0, w: 3.2, top: 3.2 }])
  b.box(0, H + 0.2, 0, W + 1.5, 0.4, D + 1.5, 'concrete2')
}
