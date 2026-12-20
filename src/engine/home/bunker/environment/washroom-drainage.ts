import { BUNKER_FLOOR } from '../geometry'
import type { BunkerGeometry } from '../geometry'

/** Shallow grated trench catches runoff in front of the shared shower stalls. */
export function buildBunkerWashroomDrainage(g: BunkerGeometry) {
  const centerX = 14.0
  const z = 3.38
  g.box('bunker:washroom:drain-channel', 'dark', [5.9, 0.025, 0.14], [centerX, BUNKER_FLOOR + 0.021, z])
  g.box('bunker:washroom:drain-rail:north', 'metal', [5.9, 0.018, 0.025], [centerX, BUNKER_FLOOR + 0.04, z - 0.07])
  g.box('bunker:washroom:drain-rail:south', 'metal', [5.9, 0.018, 0.025], [centerX, BUNKER_FLOOR + 0.04, z + 0.07])
  for (let x = 11.15; x <= 16.85; x += 0.38)
    g.box('bunker:washroom:drain-grate', 'metal', [0.035, 0.018, 0.105], [x, BUNKER_FLOOR + 0.045, z])

  // A stainless grab rail and robe hooks sit beside the laundry zone, outside the walking line.
  g.cylinder('bunker:washroom:grab-rail', 0.028, 1.45, [17.37, BUNKER_FLOOR + 1.22, 5.35], 'metal', [Math.PI / 2, 0, 0])
  for (const zHook of [4.75, 5.95]) {
    g.cylinder(`bunker:washroom:grab-rail-mount:${zHook}`, 0.065, 0.06, [17.37, BUNKER_FLOOR + 1.22, zHook], 'dark', [Math.PI / 2, 0, 0])
    g.cylinder(`bunker:washroom:robe-hook:${zHook}`, 0.018, 0.14, [17.37, BUNKER_FLOOR + 1.31, zHook], 'orange', [0, 0, Math.PI / 2])
  }
}
