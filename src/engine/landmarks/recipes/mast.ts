import type { LandmarkRecipe } from '../types'
import { lattice } from './craters'

/** Станция слежения: чаша антенны на бетонном барабане смотрит туда, где уже никого нет. */
export const dish: LandmarkRecipe = {
  lands: ['mesa', 'salt', 'steppe'], radius: 9, stash: 'Аппаратный шкаф', slope: 0.3, sink: 0.4,
  build(kit, random) {
    const tilt = 0.5 + random() * 0.4, c = Math.cos(tilt), s = Math.sin(tilt), R = 4.6, at = (t: number, a: number) => ({ x: 0, y: 5.4 + c * t, z: -s * t, a })
    kit.loft('concrete', [{ x: 0, y: -0.6, z: 0, a: 1.9 }, { x: 0, y: 2.6, z: 0, a: 1.6 }, { x: 0, y: 2.8, z: 0, a: 1.8 }, { x: 0, y: 3, z: 0, a: 1.8 }], { sides: 18 })
    kit.solid([3, 3.4, 3], [0, 1.4, 0])
    kit.box('dark', [0.9, 1.9, 0.1], [0, 1.1, -1.73]); kit.box('metal', [1.4, 0.9, 1.2], [0, 3.5, 0])
    for (const x of [-0.8, 0.8]) kit.beam('metal', [x, 3, 0.1], [x * 0.7, 5.2, 0.1], 0.22)
    // Чаша из двух слоёв: снаружи и изнутри видна разная сторона обшивки.
    const profile = Array.from({ length: 9 }, (_, i) => { const r = (i / 8) * R; return at((r * r) / (R * 1.75), Math.max(0.05, r)) })
    kit.loft('paintWhite', profile, { sides: 28, capEnd: false }); kit.loft('hullRust', profile.map((ring) => ({ ...ring, y: ring.y + c * 0.07, z: ring.z - s * 0.07 })).reverse(), { sides: 28, capStart: false })
    const rim = (angle: number, r = R, t = R / 1.75): [number, number, number] => [Math.cos(angle) * r, 5.4 + c * t + Math.sin(angle) * r * s, -s * t + Math.sin(angle) * r * c]
    for (let i = 0; i < 28; i++) kit.beam('rust', rim((i / 28) * Math.PI * 2), rim(((i + 1) / 28) * Math.PI * 2), 0.09)
    const focus: [number, number, number] = [0, 5.4 + c * 4.4, -s * 4.4]
    for (let i = 0; i < 3; i++) kit.beam('metal', rim((i / 3) * Math.PI * 2 + 0.5), focus, 0.07)
    kit.box('dark', [0.5, 0.5, 0.5], focus)
    lattice(kit, 6, 9, 0.5, 0.25, (x, y, z) => [x + 5.6, y, z + 2.4], 'metal')
    kit.solid([1, 9, 1], [5.6, 4.4, 2.4], undefined, 'metal')
    kit.stash = [2.6, 0.4, -1.4]
  },
}
