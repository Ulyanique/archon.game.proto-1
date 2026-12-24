import type { LandmarkRecipe } from '../types'

/** Пожарная вышка: четыре наклонных столба, площадка, будка и оборванная лестница. */
export const watchtower: LandmarkRecipe = {
  lands: ['deadwood', 'steppe'], radius: 7, stash: 'Шкафчик наблюдателя', slope: 0.5, sink: 0.3,
  build(kit, random) {
    const H = 8.4, leg = (x: number, z: number, y: number): [number, number, number] => [x * (2.1 - 0.62 * (y / H)), y, z * (2.1 - 0.62 * (y / H))]
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      const a = leg(x, z, -0.5), b = leg(x, z, H)
      kit.loft('bark', [{ x: a[0], y: a[1], z: a[2], a: 0.17 }, { x: b[0], y: b[1], z: b[2], a: 0.13 }], { sides: 8 })
      kit.solid([0.4, H, 0.4], [x * 1.8, H / 2, z * 1.8], undefined, 'wood')
    }
    for (const y of [2.6, 5.5]) for (const side of [-1, 1]) {
      kit.beam('wood', leg(-1, side, y), leg(1, side, y), 0.12, 0.08); kit.beam('wood', leg(side, -1, y), leg(side, 1, y), 0.12, 0.08)
      kit.beam('wood', leg(-side, side, y - 2.4), leg(side, side, y), 0.1, 0.05); kit.beam('wood', leg(side, side, y - 2.4), leg(side, -side, y), 0.05, 0.1)
    }
    kit.box('wood', [4.1, 0.14, 4.1], [0, H, 0], undefined, true)
    for (const side of [-1, 1]) for (const [sx, sz, x, z] of [[4, 0.06, 0, side * 2], [0.06, 4, side * 2, 0]] as const) for (const y of [0.5, 0.95]) if (random() > 0.18) kit.box('wood', [sx, 0.1, sz], [x, H + y, z])
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.box('wood', [0.1, 2.5, 0.1], [x * 1.45, H + 1.25, z * 1.45])
    for (const side of [-1, 1]) { kit.box('wood', [2.8, 1, 0.06], [0, H + 0.55, side * 1.45]); kit.box('wood', [0.06, 1, 2.8], [side * 1.45, H + 0.55, 0]) }
    for (const side of [-1, 1]) kit.box('rust', [3.9, 0.06, 2.2], [0, H + 2.85, side * 0.98], [side * 0.36, 0, 0])
    // Лестница: нижние ступени целы, выше оборвана.
    for (const x of [-0.3, 0.3]) kit.beam('wood', [x, 0, 2.7], [x, 5.4, 1.75], 0.08)
    for (let i = 0; i < 12; i++) if (random() > 0.2) kit.box('wood', [0.62, 0.05, 0.07], [0, 0.4 + i * 0.42, 2.63 - i * 0.074])
    kit.stash = [1, 0.3, -0.8]
  },
}

/** Делянка: штабель брёвен, волокуша и пни, на которых застряла пила. */
export const loggers: LandmarkRecipe = {
  lands: ['deadwood'], radius: 8, stash: 'Сундук лесорубов', slope: 0.35,
  build(kit, random) {
    let row = 5
    for (let layer = 0; row > 0; layer++, row--) for (let i = 0; i < row; i++) {
      const x = (i - (row - 1) / 2) * 0.58, y = 0.28 + layer * 0.5, shift = (random() - 0.5) * 0.7, r = 0.25 + random() * 0.04
      kit.loft('bark', [{ x, y, z: -2.7 + shift, a: r }, { x: x + 0.02, y: y + 0.02, z: 0, a: r * 0.97 }, { x, y, z: 2.7 + shift, a: r * 0.9 }], { sides: 10 })
    }
    kit.solid([2.8, 1.3, 5.6], [0, 0.65, 0], undefined, 'wood').solid([1.6, 1, 5.4], [0, 1.7, 0], undefined, 'wood')
    for (const x of [-1.75, 1.75]) for (const z of [-1.8, 1.8]) kit.beam('wood', [x, -0.3, z], [x * 1.04, 1.7, z], 0.13)
    for (const [x, z, r] of [[4.2, -1.6, 0.42], [5.2, 2, 0.34], [-4.6, 2.6, 0.4]] as const) {
      kit.loft('bark', [{ x, y: -0.3, z, a: r * 1.6, shape: (a) => 1 + 0.16 * Math.sin(a * 5) }, { x, y: 0.18, z, a: r * 1.08 }, { x, y: 0.62, z, a: r }], { sides: 12 })
      kit.solid([r * 1.7, 0.6, r * 1.7], [x, 0.3, z], undefined, 'wood')
    }
    kit.box('metal', [0.012, 0.18, 1.5], [4.2, 0.62, -1.6], [0.1, 0.5, 0.14])
    for (const z of [-0.9, 0.65]) kit.box('wood', [0.06, 0.24, 0.06], [4.2 + Math.sin(0.5) * z, 0.74, -1.6 + Math.cos(0.5) * z])
    kit.stash = [-3.2, 0, -0.8]
  },
}
