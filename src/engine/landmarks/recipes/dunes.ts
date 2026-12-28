import type { LandmarkRecipe } from '../types'

/** Остов ангара: дуги торчат из песка, на части держится обшивка. */
export const hangar: LandmarkRecipe = {
  lands: ['dunes'], radius: 15, stash: 'Засыпанный ящик', slope: 0.42, sink: 1.6,
  build(kit, random) {
    const COUNT = 7, SPAN = 7.5, HEIGHT = 7.4
    for (let i = 0; i < COUNT; i++) {
      const z = (i - (COUNT - 1) / 2) * 3.6, broken = random() < 0.3, end = broken ? 0.45 + random() * 0.2 : 1, sag = (random() - 0.5) * 0.35, path: [number, number, number][] = []
      for (let k = 0; k <= 14; k++) { const angle = Math.PI * (k / 14) * end; path.push([-Math.cos(angle) * SPAN, Math.sin(angle) * HEIGHT, z + sag * Math.sin(angle)]) }
      for (let k = 0; k < path.length - 1; k++) kit.beam('rust', path[k]!, path[k + 1]!, 0.18, 0.34)
      kit.solid([0.5, 3.4, 0.5], [-SPAN + 0.25, 1.6, z], [0, 0, -0.14], 'rust')
      if (!broken) kit.solid([0.5, 3.4, 0.5], [SPAN - 0.25, 1.6, z], [0, 0, 0.14], 'rust')
    }
    // Обшивка держится полосами между соседними дугами.
    for (let i = 0; i < COUNT - 1; i++) for (let k = 0; k < 9; k++) {
      if (random() < 0.62) continue
      const angle = Math.PI * ((k + 0.5) / 11), z = (i - (COUNT - 1) / 2) * 3.6 + 1.8
      kit.box('hullRust', [0.05, 2.15, 3.5], [-Math.cos(angle) * SPAN * 1.02, Math.sin(angle) * HEIGHT * 1.02, z], [0, 0, Math.PI / 2 - angle + Math.PI / 2 - 0.02 + (random() - 0.5) * 0.06])
    }
    for (const x of [-4.6, 0, 4.6]) { const y = Math.sqrt(1 - (x / SPAN) ** 2) * HEIGHT; kit.beam('rust', [x, y, -10.4], [x, y, 10.4], 0.12) }
    kit.stash = [-3, 1.6, 2]
  },
}

/** Тягач с цистерной, занесённый по кабину. */
export const tanker: LandmarkRecipe = {
  lands: ['dunes', 'steppe', 'craters'], radius: 8, stash: 'Бардачок тягача', slope: 0.3, sink: 0.35,
  build(kit, random) {
    const lean = (random() - 0.5) * 0.12
    const wheel = (x: number, z: number) => {
      kit.loft('rubber', [{ x: x - 0.2, y: 0.62, z, a: 0.56 }, { x: x - 0.14, y: 0.62, z, a: 0.66 }, { x: x + 0.14, y: 0.62, z, a: 0.66 }, { x: x + 0.2, y: 0.62, z, a: 0.56 }], { sides: 18, side: undefined })
      kit.loft('rust', [{ x: x - 0.23, y: 0.62, z, a: 0.3 }, { x: x + 0.23, y: 0.62, z, a: 0.3 }], { sides: 12 })
    }
    for (const side of [-1, 1]) for (const z of [-4.6, 1.2, 2.6]) wheel(side * 1.12, z)
    for (const x of [-0.45, 0.45]) kit.beam('dark', [x, 0.95, -5.4], [x, 0.95, 4.2], 0.12, 0.24)
    // Кабина: капот, стойки, крыша; лобовое стекло выбито.
    kit.box('paintSand', [2.1, 0.95, 1.5], [0, 1.55, -5.1], [0.06, 0, lean * 0.4], true)
    kit.box('dark', [1.5, 0.6, 0.08], [0, 1.5, -5.9])
    for (let i = 0; i < 6; i++) kit.box('rust', [1.4, 0.04, 0.05], [0, 1.28 + i * 0.09, -5.95])
    kit.box('paintSand', [2.2, 1, 1.7], [0, 1.6, -3.6], [0, 0, 0], true)
    for (const x of [-1.02, 1.02]) for (const z of [-4.3, -2.8]) kit.beam('paintSand', [x, 2.05, z], [x * 0.93, 2.95, z + (z < -4 ? 0.3 : 0)], 0.1)
    kit.box('paintSand', [2.05, 0.09, 1.55], [0, 2.98, -3.45], [0.02, 0, lean], true)
    for (const x of [-0.62, 0.62]) kit.pipe('rust', [[x, 1.55, -5.98], [x, 1.55, -5.86]], 0.15, 12)
    // Цистерна с кольцами жёсткости и люком.
    const tank = (z: number, r: number) => ({ x: 0, y: 2.1, z, a: r, b: r * 0.92 })
    kit.loft('hullRust', [tank(-2.3, 0.35), tank(-2.2, 0.85), tank(-2, 1.12), tank(4, 1.12), tank(4.2, 0.85), tank(4.3, 0.35)], { sides: 20 })
    for (const z of [-1.6, 0.4, 2.2, 3.7]) kit.loft('rust', [tank(z, 1.13), tank(z + 0.02, 1.17), tank(z + 0.1, 1.17), tank(z + 0.12, 1.13)], { sides: 20, capStart: false, capEnd: false })
    kit.pipe('dark', [[0, 3.05, 1], [0, 3.36, 1]], 0.34, 12)
    kit.solid([2.1, 2.1, 6.4], [0, 2.1, 1], undefined, 'rust')
    kit.solid([2.4, 1, 3], [0, 0.6, 1.9], undefined, 'rust')
    kit.stash = [1.9, 0.35, -3.6]
  },
}
