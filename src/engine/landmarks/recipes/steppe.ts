import type { LandmarkRecipe } from '../types'
import { lattice } from './craters'

/** Ветряк-водокачка: ферма, колесо с лопастями и сухой бак. */
export const windpump: LandmarkRecipe = {
  lands: ['steppe', 'dunes', 'salt'], radius: 6, stash: 'Ящик у водокачки', slope: 0.4, sink: 0.2,
  build(kit, random) {
    const H = 8, spin = random() * 1, blades = 14
    lattice(kit, 5, H, 1.25, 0.24, (x, y, z) => [x, y, z])
    kit.solid([2.2, 5, 2.2], [0, 2.4, 0], undefined, 'metal')
    kit.box('dark', [0.3, 0.32, 0.9], [0, H + 0.3, 0])
    for (let i = 0; i < blades; i++) {
      if (random() < 0.16) continue
      const a = (i / blades) * Math.PI * 2 + spin, c = Math.cos(a), s = Math.sin(a)
      kit.beam('rust', [c * 0.2, H + 0.3 + s * 0.2, -0.6], [c * 1.7, H + 0.3 + s * 1.7, -0.6], 0.05, 0.03)
      kit.box('metal', [0.42, 1.05, 0.025], [c * 1.25, H + 0.3 + s * 1.25, -0.63], [0, 0.35, a - Math.PI / 2])
    }
    kit.beam('rust', [0, H + 0.3, 0.4], [0, H + 0.36, 2.2], 0.07)
    kit.box('hullRust', [0.04, 0.95, 1.15], [0, H + 0.42, 2.6])
    kit.pipe('dark', [[0, -0.2, 0], [0, H, 0]], 0.05, 6)
    const tank = (y: number, a: number) => ({ x: 3.4, y, z: 0.6, a })
    kit.loft('hullRust', [tank(-0.2, 1.2), tank(1.25, 1.2), tank(1.3, 1.24), tank(1.36, 1.2), tank(1.36, 1.1), tank(0.25, 1.1), tank(0.2, 0.05)], { sides: 22, capStart: false })
    kit.solid([2.1, 1.35, 2.1], [3.4, 0.65, 0.6], undefined, 'metal')
    kit.pipe('rust', [[0, 0.9, 0.05], [1.2, 1.5, 0.3], [2.5, 1.6, 0.5]], 0.05, 6)
    kit.stash = [-2, 0.2, 1.5]
  },
}

/** Бетонная остановка на забытом тракте: навес-крыло, лавка, расписание, которое никто не снял. */
export const busStop: LandmarkRecipe = {
  lands: ['steppe', 'craters', 'dunes'], radius: 7, stash: 'Забытый чемодан', slope: 0.26, sink: 0.12,
  build(kit, random) {
    kit.box('concrete2', [6.4, 0.24, 3.4], [0, 0.05, 0], undefined, true)
    kit.box('plasterB', [5.6, 2.6, 0.24], [0, 1.4, 1.35], undefined, true)
    for (const side of [-1, 1]) kit.box('concrete', [0.24, 2.6, 1.7], [side * 2.7, 1.4, 0.55], [0, side * 0.12, 0], true)
    // Крыша поднимается к дороге; один угол отколот, видна арматура.
    kit.box('concrete', [4.6, 0.2, 3.9], [-0.8, 2.9, -0.35], [0.13, 0, 0], true)
    kit.box('concrete', [1.5, 0.2, 2.3], [2.25, 2.85, 0.45], [0.13, 0, 0.03])
    for (let i = 0; i < 4; i++) kit.pipe('rust', [[1.5 + i * 0.35, 3.08, -0.65], [1.55 + i * 0.36, 3.1 + random() * 0.15, -1.3 - random() * 0.5]], 0.012, 4)
    // Мозаика: ломаные полосы плитки на задней стене.
    const inks = ['orange', 'green', 'paintWhite', 'rust', 'paintBlue'] as const
    for (let i = 0; i < 26; i++) for (let k = 0; k < 5; k++) if (random() > 0.3) kit.box(inks[(k + (i > 13 ? 26 - i : i)) % 5]!, [0.17, 0.17, 0.02], [-2.35 + i * 0.185, 1.05 + k * 0.19 + Math.sin(i * 0.5) * 0.28, 1.22])
    kit.box('wood', [3.6, 0.07, 0.5], [-0.6, 0.62, 0.85], undefined, true)
    for (const x of [-2, 0.8]) kit.box('concrete2', [0.2, 0.46, 0.44], [x, 0.38, 0.85])
    kit.beam('rust', [3.6, 0, -1.5], [3.75, 2.7, -1.55], 0.08)
    kit.box('paintBlue', [0.05, 0.6, 0.9], [3.73, 2.4, -1.55], [0, 0, -0.05])
    kit.stash = [1.7, 0.17, 0.5]
  },
}

/** Два легковых остова нос к носу: авария, которую некому было разбирать. */
export const crash: LandmarkRecipe = {
  lands: ['steppe', 'salt', 'craters', 'mesa'], radius: 7, stash: 'Багажник', slope: 0.3, sink: 0.12,
  build(kit, random) {
    for (const [dir, x, turn, paint] of [[1, 0, 0.12, 'paintBlue'], [-1, 0.9, 0.42, 'paintSand']] as const) {
      const c = Math.cos(turn), s = Math.sin(turn), put = (px: number, y: number, pz: number): [number, number, number] => [x + px * c + pz * dir * s, y, -px * s + (pz * c + 2.45) * dir]
      const yaw = Math.atan2(put(0, 0, 1)[0] - put(0, 0, 0)[0], put(0, 0, 1)[2] - put(0, 0, 0)[2]), side = (px: number, y: number, pz: number, size: [number, number, number], mat: Parameters<typeof kit.box>[0], pitch = 0, solid = false) => kit.box(mat, size, put(px, y, pz), [pitch, yaw, 0], solid)
      side(0, 0.62, 0, [1.7, 0.42, 4.1], paint, 0, true); side(0, 0.4, 0, [1.5, 0.2, 3.7], 'dark')
      side(0, 0.86, -1.45, [1.55, 0.1, 1.15], paint, -0.16 * dir); side(0, 0.9, 1.5, [1.55, 0.12, 0.9], paint)
      side(0, 1.42, 0.25, [1.3, 0.07, 1.5], paint, 0, true)
      for (const px of [-0.72, 0.72]) {
        kit.beam(paint, put(px, 0.82, -0.85), put(px * 0.88, 1.4, -0.42), 0.07)
        kit.beam(paint, put(px, 0.82, 0.25), put(px * 0.88, 1.4, 0.25), 0.07)
        kit.beam(paint, put(px, 0.82, 1.35), put(px * 0.88, 1.4, 0.95), 0.08)
        for (const pz of [-1.3, 1.3]) {
          if (random() < 0.3) continue
          const a = put(px * 1.02, 0.32, pz), b = put(px * 1.24, 0.32, pz)
          kit.loft('rubber', [{ x: a[0], y: a[1], z: a[2], a: 0.32 }, { x: b[0], y: b[1], z: b[2], a: 0.32 }], { sides: 14 })
          kit.loft('metal', [{ x: a[0], y: a[1], z: a[2], a: 0.17 }, { x: b[0] + (b[0] - a[0]) * 0.06, y: b[1], z: b[2] + (b[2] - a[2]) * 0.06, a: 0.17 }], { sides: 10 })
        }
      }
      side(-0.35, 0.84, 0.05, [0.5, 0.5, 0.12], 'cloth', 0.2 * dir); side(0.35, 0.84, 0.05, [0.5, 0.5, 0.12], 'cloth', 0.2 * dir)
    }
    kit.stash = [-1.8, 0.12, 3.6]
  },
}
