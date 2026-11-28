import { buildBunker } from './procedural-parts/bunker'
import { buildCamp } from './procedural-parts/camp'
import { buildHamlet } from './procedural-parts/hamlet'
import { buildLab } from './procedural-parts/lab'
import { buildOutpost } from './procedural-parts/outpost'
import { buildRuin } from './procedural-parts/ruin'
import { PROC_LOGS } from '../../game/story'
import { hash2, mulberry, smooth } from '../noise'
import { B } from './builder'

// ───────────────────────── Процедурные сайты ─────────────────────────
export function buildProc(b: B) {
  const r = b.r,
    t = b.s.type
  // Отдельный генератор для мебели: основной поток r() трогать нельзя —
  // от него зависит вся застройка сайта (и тесты состава мира).
  const fr = mulberry(hash2(b.s.x, b.s.z) + 977)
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
  const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)]
  const loot = (): [string, number][] => {
    const pool: [string, number, number][] = [
      ['a_9mm', 6, 20],
      ['a_762', 4, 10],
      ['a_12g', 3, 8],
      ['f_ration', 1, 2],
      ['d_water', 1, 2],
      ['m_bandage', 1, 3],
      ['m_stim', 1, 1],
      ['c_scrap', 2, 6],
      ['c_circuit', 1, 3],
      ['c_chem', 1, 3],
      ['c_powder', 1, 4],
      ['e_battery', 1, 1],
      ['t_lockpick', 1, 1],
      ['m_antibio', 1, 1],
      ['g_frag', 1, 2],
      ['a_cell', 2, 6],
      ['e_relay', 1, 1],
      ['w_pistol', 1, 1],
      ['w_crowbar', 1, 1],
      ['f_jerky', 1, 3],
      ['c_resin', 1, 2],
      ['m_antidote', 1, 1],
    ]
    const out: [string, number][] = []
    for (let i = 0; i < 2 + Math.floor(r() * 3); i++) {
      const p = pick(pool)
      out.push([p[0], p[1] + Math.floor(r() * (p[2] - p[1] + 1))])
    }
    return out
  }
  const termId = () => 'proc:' + Math.floor(r() * PROC_LOGS.length) + ':' + Math.floor(r() * PROC_LOGS.length)
  const danger = smooth(100, 1800, Math.hypot(b.s.x, b.s.z))
  if (t === 'ruin') {
    buildRuin({ b, r, fr, furn, furnishRoom, pick, loot, termId, danger })
  } else if (t === 'camp') {
    buildCamp({ b, r, fr, furn, furnishRoom, pick, loot, termId, danger })
  } else if (t === 'bunker') {
    buildBunker({ b, r, fr, furn, furnishRoom, pick, loot, termId, danger })
  } else if (t === 'outpost') {
    buildOutpost({ b, r, fr, furn, furnishRoom, pick, loot, termId, danger })
  } else if (t === 'lab') {
    buildLab({ b, r, fr, furn, furnishRoom, pick, loot, termId, danger })
  } else if (t === 'hamlet') {
    buildHamlet({ b, r, fr, furn, furnishRoom, pick, loot, termId, danger })
  }
  b.rock((r() - 0.5) * 40, (r() - 0.5) * 40, 1.5 + r() * 2)
  // Отдельные постоянные ID: свет не сдвигает ни r(), ни ID старых объектов.
  if (t === 'hamlet')
    for (const [suffix, x, z] of [
      ['west', -10, -4],
      ['east', 10, 2],
    ] as const) {
      b.add({ id: `${b.s.id}:light-${suffix}`, k: 'lamp', x: b.s.x + x, y: b.s.y0 + 2.95, z: b.s.z + z, kind: 'amber', ceil: true })
    }
}
