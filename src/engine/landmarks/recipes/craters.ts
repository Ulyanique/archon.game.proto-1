import type { Kit } from '../kit'
import type { LandmarkRecipe } from '../types'

/** Невзорвавшийся снаряд старой войны: вошёл в грунт под углом и остался. */
export const dud: LandmarkRecipe = {
  lands: ['craters'], radius: 7, stash: 'Ящик сапёров', slope: 0.6, sink: 0.4,
  build(kit, random) {
    const tilt = 0.5 + random() * 0.25, dx = Math.sin(tilt), dy = Math.cos(tilt), at = (t: number, a: number) => ({ x: dx * t, y: dy * t - 0.5, z: 0, a })
    kit.loft('paintOlive', [at(-1.4, 0.75), at(0.6, 0.85), at(3.1, 0.82), at(4.4, 0.55), at(4.9, 0.42)], { sides: 18 })
    kit.loft('hazard', [at(1.7, 0.865), at(1.72, 0.875), at(2.2, 0.87), at(2.22, 0.855)], { sides: 18, capStart: false, capEnd: false })
    for (let i = 0; i < 4; i++) {
      const turn = (i / 4) * Math.PI * 2 + 0.4, oy = Math.cos(turn), oz = Math.sin(turn)
      kit.beam('rust', [dx * 3.9 - dy * oy * 0.5, dy * 3.9 + dx * oy * 0.5 - 0.5, oz * 0.5], [dx * 5.5 - dy * oy * 1.35, dy * 5.5 + dx * oy * 1.35 - 0.5, oz * 1.35], 0.05, 0.75)
    }
    kit.solid([1.5, 5.6, 1.5], [dx * 1.9, dy * 1.9 - 0.4, 0], [0, 0, -tilt], 'rust')
    // Верёвка на колышках: место кто-то огородил.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, b = ((i + 1) / 7) * Math.PI * 2, r = 4.4
      kit.beam('wood', [Math.cos(a) * r, -0.3, Math.sin(a) * r], [Math.cos(a) * r + 0.05, 1, Math.sin(a) * r], 0.07)
      if (i !== 2) kit.pipe('cloth', [[Math.cos(a) * r, 0.9, Math.sin(a) * r], [(Math.cos(a) + Math.cos(b)) * r * 0.49, 0.68, (Math.sin(a) + Math.sin(b)) * r * 0.49], [Math.cos(b) * r, 0.9, Math.sin(b) * r]], 0.012, 4, false)
    }
    kit.stash = [3.4, 0.4, 2.6]
  },
}

/** Ферма: четыре пояса, распорки и раскосы между ярусами. */
export function lattice(kit: Kit, levels: number, height: number, bottom: number, top: number, place: (x: number, y: number, z: number) => [number, number, number], mat: 'rust' | 'metal' = 'rust') {
  const corner = (level: number, k: number) => {
    const half = bottom + (top - bottom) * (level / levels), sx = k === 0 || k === 3 ? -1 : 1, sz = k < 2 ? -1 : 1
    return place(sx * half, (level / levels) * height, sz * half)
  }
  for (let level = 0; level < levels; level++) for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4
    kit.beam(mat, corner(level, k), corner(level + 1, k), 0.13)
    kit.beam(mat, corner(level + 1, k), corner(level + 1, next), 0.07)
    kit.beam(mat, corner(level, level % 2 ? k : next), corner(level + 1, level % 2 ? next : k), 0.06)
  }
}

/** Опора линии, сломанная ударной волной: низ стоит, верх лежит рядом. */
export const pylon: LandmarkRecipe = {
  lands: ['craters', 'steppe', 'dunes'], radius: 13, stash: 'Ящик связистов', slope: 0.45,
  build(kit, random) {
    const bend = 0.16 + random() * 0.1
    lattice(kit, 4, 7.5, 1.7, 1, (x, y, z) => [x + (y / 7.5) ** 2 * bend * 6, y - 0.4, z])
    // Верх рухнул набок и лежит с задранной траверсой.
    const lay = (x: number, y: number, z: number): [number, number, number] => [2.6 + y * 0.97, 0.75 + x * 0.9 + y * 0.05, z + 0.8]
    lattice(kit, 5, 9, 0.85, 0.35, lay)
    for (const y of [4.6, 7.4]) kit.beam('rust', lay(0, y, -3), lay(0, y + 0.1, 3), 0.14)
    for (const z of [-1, 1]) for (const x of [-1, 1]) kit.box('concrete2', [0.9, 0.7, 0.9], [x * 1.75, 0.1, z * 1.75])
    for (const z of [-2.8, 2.8]) kit.pipe('dark', [lay(0, 7.4, z), [12.5, 0.1, z * 1.6], [15, 0.05, z * 2.6]], 0.025, 5)
    kit.solid([3.4, 6.5, 3.4], [0.3, 3, 0], undefined, 'metal')
    kit.solid([9, 1.5, 1.5], [7, 0.8, 0.8], undefined, 'metal')
    kit.stash = [-2.8, 0, 0.6]
  },
}
