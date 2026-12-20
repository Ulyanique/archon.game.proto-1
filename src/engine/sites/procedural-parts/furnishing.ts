import type { B } from '../builder'
import type { Rnd } from '../types'

// Отдельный поток fr не расходует RNG планировки и добычи.
export function createFurnishing(b: B, fr: Rnd) {
  const furn = (kind: string, lx: number, lz: number, ry = 0) => b.furn(kind, lx, lz, 0, ry)
  /** «обжитой» интерьер: койка, стол со стулом, шкафчики, очаг */
  const furnishRoom = (w: number, d: number, o: { fire?: boolean; beds?: number } = {}) => {
    const beds = o.beds ?? 1
    for (let i = 0; i < beds; i++) furn('bed', -w / 2 + 0.9, -d / 2 + 1.6 + i * 2.4, Math.PI / 2)
    furn('table', w / 2 - 2.2, d / 2 - 1.6, fr() * 0.6)
    furn('chair', w / 2 - 2.2, d / 2 - 2.9, Math.PI + (fr() - 0.5) * 0.5)
    furn('lockerbank', 0.4 + (fr() - 0.5) * 1.2, -d / 2 + 0.5, 0)
    if (fr() > 0.4) furn('shelf', -w / 2 + 0.5, d / 2 - 2.0, Math.PI / 2)
    if (o.fire) furn('barrelfire', -1.4, 0.4)
    if (fr() > 0.55) furn('cratebox', w / 2 - 1.2, -d / 2 + 1.0, fr() * 0.8)
  }
  return { furn, furnishRoom }
}
