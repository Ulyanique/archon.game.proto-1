import { label } from '../../../assemblies/label'
import { BUNKER_FLOOR } from '../geometry'
import type { BunkerGeometry } from '../geometry'

/** Shared meal service and shift board dress the mess hall without changing the repeated cabin set. */
export function buildBunkerGalleyDressing(g: BunkerGeometry) {
  // Two reusable stainless meal trays sit on the common table, with mismatched but serviceable cups.
  for (const [id, x] of [['a', 5.15], ['b', 7.55]] as const) {
    g.box(`bunker:mess-tray:${id}`, 'metal', [0.72, 0.025, 0.44], [x, BUNKER_FLOOR + 0.91, 5.55])
    g.cylinder(`bunker:mess-bowl:${id}`, 0.13, 0.065, [x - 0.13, BUNKER_FLOOR + 0.96, 5.55], id === 'a' ? 'metal' : 'dark')
    g.cylinder(`bunker:mess-cup:${id}`, 0.052, 0.12, [x + 0.19, BUNKER_FLOOR + 0.985, 5.55], id === 'a' ? 'orange' : 'green')
    g.cylinder(`bunker:mess-cup-rim:${id}`, 0.054, 0.012, [x + 0.19, BUNKER_FLOOR + 1.05, 5.55], 'metal')
    g.box(`bunker:mess-spoon:${id}`, 'metal', [0.018, 0.012, 0.17], [x + 0.01, BUNKER_FLOOR + 0.94, 5.55], [0, 0, 0.18])
  }

  // Identical ration tins and folded dry-goods sacks fill the three open distribution shelves.
  for (const [row, shelfY] of [0.5, 1.0, 1.5].entries()) {
    for (let column = 0; column < 3; column++) {
      const z = 4.38 + column * 0.55
      const x = 3.02 + (column % 2) * 0.04
      g.cylinder(`bunker:ration-tin:${row}-${column}`, 0.085, 0.15, [x, BUNKER_FLOOR + shelfY + 0.105, z], column === 1 ? 'green' : 'metal')
      g.cylinder(`bunker:ration-tin-lid:${row}-${column}`, 0.088, 0.02, [x, BUNKER_FLOOR + shelfY + 0.19, z], 'orange')
    }
  }
  g.box('bunker:ration-rack-tag', label('ПАЙКИ · ВЫДАЧА'), [0.025, 0.17, 0.72], [3.2, BUNKER_FLOOR + 1.78, 5.0])

  // A wall-mounted shift board gives the shared kitchen a practical, lived-in focal point.
  g.box('bunker:mess-shift-board:frame', 'dark', [0.09, 1.25, 1.62], [10.34, BUNKER_FLOOR + 1.92, 5.05])
  g.box('bunker:mess-shift-board:face', 'wood', [0.035, 1.1, 1.46], [10.28, BUNKER_FLOOR + 1.92, 5.05])
  g.box('bunker:mess-shift-board:title', label('ГРАФИК СМЕН'), [0.025, 0.24, 1.24], [10.25, BUNKER_FLOOR + 2.31, 5.05])
  for (const [i, z] of [4.66, 5.05, 5.44].entries()) {
    g.box(`bunker:mess-shift-card:${i + 1}`, i === 1 ? 'hazard' : 'bathTile', [0.02, 0.2, 0.3], [10.245, BUNKER_FLOOR + 1.83, z])
    g.cylinder(`bunker:mess-shift-pin:${i + 1}`, 0.025, 0.025, [10.225, BUNKER_FLOOR + 1.93, z], i === 1 ? 'orange' : 'metal', [0, Math.PI / 2, 0])
  }
}
