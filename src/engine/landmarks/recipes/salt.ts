import * as THREE from 'three'
import type { LandmarkRecipe } from '../types'

/** Баржа, оставшаяся на дне ушедшего моря: корпус накренился, борт прорвало. */
export const barge: LandmarkRecipe = {
  lands: ['salt'], radius: 15, stash: 'Рундук баржи', slope: 0.16, sink: 0.5,
  build(kit, random) {
    const L = 22, W = 6.6, H = 3, tilt = 0.09 + random() * 0.05, up = (x: number, y: number) => y + x * tilt
    // Обводы: скула скруглена, нос заострён и поднят, корма срезана.
    const section = (angle: number) => { const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle)), n = Math.sin(angle) > 0 ? 3.4 : 9; return (c ** n + s ** n) ** (-1 / n) }
    const frame = (z: number, half: number, rise = 0, deep = H / 2) => ({ x: 0, y: H / 2 + rise, z, a: half, b: deep, shape: section })
    kit.loft('hullRust', [frame(-L / 2 - 1.6, 0.12, 1.25, 0.85), frame(-L / 2 - 0.9, 0.95, 0.95, 1.07), frame(-L / 2 + 0.6, 2, 0.55, 1.25), frame(-L / 2 + 2.6, 2.9, 0.16, 1.46), frame(-L / 2 + 5, W / 2), frame(L / 2 - 3, W / 2), frame(L / 2 - 1.2, W / 2 - 0.2, 0.08, 1.42), frame(L / 2 - 1.15, W / 2 - 0.5, 0.1, 1.3)], { sides: 28, side: new THREE.Vector3(1, tilt, 0) })
    for (const side of [-1, 1]) {
      const x = side * (W / 2 - 0.02)
      kit.pipe('rust', [[side * 0.9, up(0, H + 0.62), -L / 2 - 0.8], [side * 2.4, up(side * 2.4, H + 0.3), -L / 2 + 1.6], [x, up(x, H + 0.12), -L / 2 + 5], [x, up(x, H + 0.12), L / 2 - 1.4]], 0.11, 6)
      for (let i = 0; i < 9; i++) if (random() > 0.25) kit.beam('rust', [x, up(x, H), -5.6 + i * 1.9], [x + 0.04, up(x, H + 0.95), -5.6 + i * 1.9], 0.05)
      kit.pipe('rust', [[x, up(x, H + 0.94), -5.6], [x + 0.06, up(x, H + 0.88), 1], [x, up(x, H + 0.94), 9.6]], 0.03, 5)
      kit.pipe('dark', [[side * 2.55, up(side * 2.55, H * 0.86), -L / 2 + 1.7], [side * 2.72, up(side * 2.72, H * 0.86), -L / 2 + 1.6]], 0.2, 10)
    }
    // Открытый трюм: комингс и темнота внутри, у борта пробоина.
    for (const [sx, sz, x, z] of [[3.9, 0.14, 0, -4.4], [3.9, 0.14, 0, 3.6], [0.14, 8, -1.95, -0.4], [0.14, 8, 1.95, -0.4]] as const) kit.box('rust', [sx, 0.55, sz], [x, up(x, H + 0.2), z], [0, 0, tilt])
    kit.box('dark', [3.8, 0.06, 7.9], [0, up(0, H + 0.03), -0.4], [0, 0, tilt])
    kit.box('dark', [0.1, 1.1, 1.7], [-W / 2 + 0.02, up(-W / 2, 1), -2.6], [0.24, 0, tilt])
    for (let i = 0; i < 3; i++) kit.box('hullRust', [0.05, 0.9, 0.6], [-W / 2 - 0.16 - random() * 0.1, up(-W / 2, 0.55 + i * 0.5), -3.4 + i * 0.75], [random() * 0.5, 0.4 - i * 0.3, -0.35])
    kit.solid([W - 0.1, H, L - 5.6], [0, H / 2, 2], [0, 0, tilt], 'rust').solid([W * 0.66, H, 4.4], [0, H / 2 + 0.2, -L / 2 + 2.2], [0, 0, tilt], 'rust').solid([1.8, H, 2], [0, H / 2 + 0.6, -L / 2 - 0.5], [0, 0, tilt], 'rust')
    // Рубка на корме: рамы окон без стекла, труба.
    kit.box('paintWhite', [3.6, 0.95, 3], [0, up(0, H + 0.1), 7.4], [0, 0, tilt], true)
    for (const [x, z] of [[-1.7, 6], [1.7, 6], [-1.7, 8.8], [1.7, 8.8], [0, 6]] as const) kit.box('paintWhite', [0.16, 1.1, 0.16], [x, up(x, H + 1.1), z], [0, 0, tilt])
    kit.box('rust', [4.1, 0.12, 3.5], [0, up(0, H + 1.7), 7.4], [0.03, 0, tilt], true)
    kit.pipe('rust', [[0.9, up(0.9, H + 1.6), 8.2], [0.8, up(0.8, H + 3.3), 8.2]], 0.24, 10)
    for (const x of [-2.4, 2.4]) for (const z of [-9, 4]) kit.pipe('dark', [[x, up(x, H), z], [x, up(x, H + 0.5), z]], 0.14, 8)
    kit.beam('rust', [0, up(0, H), -8.4], [0.5, up(0.5, H + 4.6), -7.6], 0.13)
    kit.stash = [-4.4, 0, -2.4]
  },
}

/** Старый причал: ряды свай с остатками настила, у берега, которого больше нет. */
export const pier: LandmarkRecipe = {
  lands: ['salt'], radius: 13, stash: 'Ящик под настилом', slope: 0.16,
  build(kit, random) {
    for (let i = 0; i < 9; i++) for (const side of [-1, 1]) {
      const z = -11 + i * 2.7, height = 1.5 + random() * 1.1, lean = (random() - 0.5) * 0.18, x = side * 1.7
      if (random() < 0.12) continue
      kit.loft('bark', [{ x, y: -0.6, z, a: 0.17 }, { x: x + lean * 0.5, y: height * 0.5, z, a: 0.155 }, { x: x + lean, y: height, z: z + lean, a: 0.13 }], { sides: 8 })
      kit.solid([0.3, height, 0.3], [x, height / 2, z], undefined, 'wood')
    }
    for (let i = 0; i < 24; i++) {
      const z = -10.6 + i * 0.52
      if (random() < 0.24) continue
      kit.box('wood', [3.9 + random() * 0.4, 0.07, 0.42], [(random() - 0.5) * 0.24, 1.62 + random() * 0.04, z], [0, (random() - 0.5) * 0.08, (random() - 0.5) * 0.05])
    }
    kit.solid([3.9, 0.12, 12], [0, 1.6, -4.6], undefined, 'wood')
    kit.solid([3, 0.1, 3.6], [0, 0.75, 2.9], [0.48, 0, 0], 'wood')
    kit.box('wood', [2.6, 0.07, 3.6], [0, 0.78, 2.9], [0.48, 0, 0])
    kit.stash = [0.6, 0, -6]
  },
}
